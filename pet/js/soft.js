/* 모아펫 · 「오늘 한눈에」 — 처음 쓰는 분도 숫자·표 없이 바로 읽히는 시각 요약 카드
   · 새 데이터를 만들지 않습니다. 이미 있는 급여·음수·산책·배변 기록을 큰 숫자·링·막대로 보여 주기만 합니다.
   · 아이콘은 선(line) SVG 한 가지 색(docs/ICON-RULES.md). 문구는 docs/VOICE-GUIDE.md(해요체, 느낌표·이모지 없음). */
window.PetSoft = (function () {
  const I = {
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9.5a4 4 0 0 1 6 0M12 9.5l1-1.8"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    ph: '<path d="M9 3h6M10 3v6l-4.5 8.5A2 2 0 0 0 7.3 20.5h9.4a2 2 0 0 0 1.8-3L14 9V3M7.5 15h9"/>',
    spark: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 7c0-1.2 1-1.6 1-2.8M12 7c0-1.2 1-1.6 1-2.8M16 7c0-1.2 1-1.6 1-2.8"/>',
    drop: '<path d="M12 3.5c3 3.8 5.5 6.6 5.5 9.6a5.5 5.5 0 0 1-11 0c0-3 2.5-5.8 5.5-9.6z"/>',
    paw: '<circle cx="6.5" cy="11" r="1.8"/><circle cx="10" cy="6.8" r="1.8"/><circle cx="14" cy="6.8" r="1.8"/><circle cx="17.5" cy="11" r="1.8"/><path d="M12 12.5c-2.8 0-5 2.2-5 4.2 0 1.6 1.3 2.3 2.8 2.3.9 0 1.5-.4 2.2-.4s1.3.4 2.2.4c1.5 0 2.8-.7 2.8-2.3 0-2-2.2-4.2-5-4.2z"/>',
    walk: '<path d="M9 20c-.8-2.4-.6-4.2.5-6.2L8 9.5c-.4-1.6.3-3 1.7-3.4 1.4-.4 2.6.4 3 1.8l1.6 5.6c.4 1.4-.1 2.6-1.3 3.4l-1.2 3"/><path d="M14.5 20l-1-2.8"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19c3-4 6-7 10-9"/>',
    shield: '<path d="M12 3l7 3v5.5c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
    eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.3v.1"/>',
    pee: '<path d="M12 3.5c2.4 3 4.2 5 4.2 7.3a4.2 4.2 0 0 1-8.4 0c0-2.3 1.8-4.3 4.2-7.3z"/><path d="M5 20h14"/>',
    pill: '<path d="M5.5 14.5l9-9a3.5 3.5 0 0 1 5 5l-9 9a3.5 3.5 0 0 1-5-5zM10 10l4 4"/>',
    comb: '<path d="M4 6h16v4H4zM6 10v8M9 10v8M12 10v8M15 10v8M18 10v8"/>',
    hosp: '<path d="M4 20V8l8-4 8 4v12zM12 10v6M9 13h6"/>',
    needle: '<path d="M15 4l5 5M13 6l5 5-8.5 8.5-3 .5.5-3zM8 14l2 2"/>',
    doc: '<path d="M12 3v12M7 10l5 5 5-5M5 20h14"/>'
  };
  const ic = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
  const day = (d) => dkey(d || new Date());
  function last7(fn) { const out = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push(fn(day(d))); } return out; }
  function spark(vals, cls) {
    const mx = Math.max(1, ...vals);
    return `<div class="sf-spark ${cls || ''}" aria-hidden="true">${vals.map((v, i) => `<i class="${i === 6 ? 'now' : ''}" style="height:${Math.max(12, Math.round(v / mx * 100))}%"></i>`).join('')}</div>`;
  }
  function ring(pct, tone) {
    const r = 21, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
    return `<svg class="sf-ring ${tone}" viewBox="0 0 52 52" width="52" height="52" aria-hidden="true"><circle cx="26" cy="26" r="${r}" fill="none" stroke-width="6" class="bg"/><circle cx="26" cy="26" r="${r}" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 26 26)" class="fg"/></svg>`;
  }
  function status() {
    let level = 0, why = '';
    try {
      const today = logsOfDay(dkey());
      const risky = today.filter(l => (typeof logRisk === 'function' ? logRisk(l) : l.risk) >= 40);
      const ex = exposedList(today);
      const al = careAlerts();
      const over = (Array.isArray(al) ? al : []).some(a => a.t === 'r');
      if (risky.length || over) { level = 2; why = risky.length ? '오늘 알러지 성분이 든 기록이 있습니다' : '지난 일정이 있습니다'; }
      else if (ex.length || (Array.isArray(al) && al.length)) { level = 1; why = ex.length ? '오늘 기록에 알러지 성분이 조금 있습니다' : '챙길 일정이 있습니다'; }
      else why = '오늘 기록은 알러지와 겹치지 않았습니다';
    } catch (e) { why = ''; }
    /* 2026-11-22 대표 지시: 「알러지 성분이 조금 있습니다」를 누르면 어떤 성분이 어느 기록에 들었는지 바로 보이게 */
    let hits = [];
    try {
      const m = {};
      logsOfDay(dkey()).forEach(l => {
        let an = null; try { an = analyzeIngredients((typeof logIng === 'function' ? logIng(l) : l.ingredients) || l.name || ''); } catch (e) { return; }
        (an.hits || []).forEach(h => { const nm = h.petLabel || h.name; if (!nm) return; const r = m[nm] || (m[nm] = { name: nm, pct: 0, recs: [] }); r.pct = Math.max(r.pct, Number(h.pct) || 0); const rn = l.name || l.type || '기록'; if (r.recs.indexOf(rn) < 0) r.recs.push(rn); });
      });
      hits = /알러지 성분/.test(why) ? Object.values(m).sort((a, b) => b.pct - a.pct) : [];
    } catch (e) { hits = []; }
    return { hits, level, why, label: ['오늘도 든든합니다', '살짝 살펴봐 주시길 바랍니다', '지금 확인해 주시길 바랍니다'][level], icon: ['shield', 'eye', 'alert'][level], tone: ['ok', 'warn', 'bad'][level] };
  }
  /* 오늘 한 줄 요약 — 위 상태(알러지·일정)와 물 목표 달성률, 아래 카드가 쓰는 값만 문장으로 묶습니다 */
  /* 한 줄 요약: 값(살펴볼 점·물 %)은 색 상자로 강조하고, 누르면 그 내용으로 갑니다(Asset 과 같은 모양). 돌려주는 값은 HTML */
  function glance(st, ts) {
    const g = (t, attr) => `<button type="button" class="glv" ${attr}>${esc(t)}</button>`;
    const a = st.level === 1 ? `오늘은 살펴볼 점이 ${g('하나', 'data-go=".sf-al,.sf-state"')} 있고`
      : st.level === 2 ? `지금 ${g('확인할 점', 'data-go=".sf-al,.sf-state"')}이 있고` : '알러지와 겹치는 기록이 없고';
    const w = ts && ts.goal ? `물은 목표의 ${g(Math.round((ts.ml || 0) / ts.goal * 100) + '%', 'data-act="route" data-v="water"')}를 마셨습니다.` : '물 목표를 정하면 마신 양도 같이 알려 드립니다.';
    return `${a} ${w}`.trim();
  }
  /* 첫 화면 한 장이 통째로 사라지지 않게(2026-11-19 대표 지적 「돌봄 누르면 예전 화면이 뜬다」): 곁가지 계산이 하나 실패해도 그 칸만 비우고 나머지는 그립니다 */
  function safe(fn, dflt) { try { const v = fn(); return v == null ? dflt : v; } catch (e) { try { console.warn('[care-home]', e && e.message); } catch (x) {} return dflt; } }
  function hero() {
    try {
      if (!window.S || !S.pet) return '';
      const k = dkey();
      const logs = S.logs || [], poops = S.poops || [], pees = S.pees || [], walks = S.walks || [];
      const feedN = logs.filter(l => l.type !== '약' && l.type !== '영양제' && day(new Date(l.ts)) === k).length;
      const feed7 = last7(d => logs.filter(l => l.type !== '약' && l.type !== '영양제' && day(new Date(l.ts)) === d).length);
      const wk = walks.filter(w => day(new Date(w.start)) === k).reduce((s, w) => s + (w.distanceKm || 0), 0);
      const wk7 = last7(d => walks.filter(w => day(new Date(w.start)) === d).reduce((s, w) => s + (w.distanceKm || 0), 0));
      const pN = poops.filter(x => day(new Date(x.ts)) === k).length + pees.filter(x => day(new Date(x.ts)) === k).length;
      const p7 = last7(d => poops.filter(x => day(new Date(x.ts)) === d).length + pees.filter(x => day(new Date(x.ts)) === d).length);
      const ts = safe(() => window.DS_PET_INTAKE && DS_PET_INTAKE.todaySummary && DS_PET_INTAKE.todaySummary(), {}) || {};
      const wMl = ts.ml || 0, wPct = ts.goal ? Math.round(wMl / ts.goal * 100) : 0;
      const w7 = last7(d => (S.waters || []).filter(w => day(new Date(w.ts)) === d).reduce((s, w) => s + (Number(w.ml) || 0), 0));
      const st = safe(status, { level: 0, why: '', label: '오늘도 든든합니다', icon: 'shield', tone: 'ok' });
      const nx = safe(() => (typeof vaxNext === 'function') ? vaxNext() : null, null);
      const sub = [safe(() => sp().label, ''), S.pet.breed].filter(Boolean).map(esc).join(' · ');
      const vax = nx ? (nx.st.state === 'overdue'
        ? `<button class="sf-chip bad" data-act="route" data-v="health"><span class="sf-ico">${ic('needle')}</span>${esc(nx.v.name)} 접종 ${-nx.st.days}일 지났습니다</button>`
        : `<button class="sf-chip" data-act="route" data-v="health"><span class="sf-ico">${ic('needle')}</span>${esc(nx.v.name)} 접종까지 ${nx.st.days}일</button>`) : '';
      const alList = safe(() => (typeof petAllergens === 'function' ? petAllergens() : []), []) || [];
      let alOpen = false; try { alOpen = localStorage.getItem('pet.fold.al') === '1'; } catch (e) {}
      /* 긴 줄 목록 대신: 민감도 수준별 막대 한 줄 + 작은 칩(높은 것부터). 12개까지 먼저 보이고 나머지는 한 번 더 펼칩니다. */
      const alLv = alList.map(a => { const v = safe(() => (typeof allergyPct === 'function') ? Number(allergyPct(a)) : 100, 100); return { a, v: isFinite(v) ? v : 100 }; }).sort((x, y) => y.v - x.v);
      const alG = [['hi', '높음', alLv.filter(x => x.v >= 60)], ['mid', '주의', alLv.filter(x => x.v >= 30 && x.v < 60)], ['lo', '낮음', alLv.filter(x => x.v < 30)]];
      const alChip = x => `<button class="sf-alc ${x.v >= 60 ? 'hi' : x.v >= 30 ? 'mid' : 'lo'}" data-act="scan-focus" data-v="${esc(x.a)}">${esc(x.a)}<small>${x.v}%</small></button>`;
      const al = !alList.length ? '' : `<details class="sf-al" data-fold="al"${alOpen ? ' open' : ''}><summary class="sf-chip sf-al-s"><span class="sf-ico">${ic('alert')}</span>알러지 주의 ${alList.length}개 <span class="sf-alm" aria-hidden="true">${alG.map(g => g[2].length ? `<i class="${g[0]}" style="flex:${g[2].length}"></i>` : '').join('')}</span><i class="sf-al-c" aria-hidden="true"></i></summary>
        <div class="sf-alv"><div class="sf-all">${alG.map(g => `<span><i class="${g[0]}"></i>민감도 ${g[1]} <b>${g[2].length}</b></span>`).join('')}</div>
        <div class="sf-alw">${alLv.slice(0, 12).map(alChip).join('')}</div>
        ${alLv.length > 12 ? `<details class="sf-alx"><summary>나머지 ${alLv.length - 12}개 보기</summary><div class="sf-alw">${alLv.slice(12).map(alChip).join('')}</div></details>` : ''}
        <p class="sf-aln">이름을 누르면 그 성분이 든 급여 기록을 찾아 줍니다. 숫자는 설정에 등록한 민감도입니다.</p></div></details>`;
      /* 2026-11-19 대표 지시 「돌봄도 가계부처럼 — 보기가 더 쉽다」: 가계부 첫 화면과 같은 차례로 —
         ① 아이 칩(누르면 그 아이로) ② 기록 단추 한 줄 ③ 오늘 기록을 한 장에(도넛 + 큰 숫자 + 한 줄 상태) ④ 항목마다 한 줄 카드(값 + 막대 + 한 줄 설명).
         새 데이터는 만들지 않고 이미 있는 기록만 다시 놓았습니다. */
      const waters = S.waters || [];
      const wN = waters.filter(w => day(new Date(w.ts)) === k).length;
      const wkN = walks.filter(w => day(new Date(w.start)) === k).length;
      const poN = poops.filter(x => day(new Date(x.ts)) === k).length, peN = pees.filter(x => day(new Date(x.ts)) === k).length;
      const total = feedN + wN + wkN + pN;
      const pct = (v, arr) => { const mx = Math.max(0, ...arr); return mx > 0 ? Math.max(v > 0 ? 6 : 0, Math.min(100, Math.round(v / mx * 100))) : 0; };
      const sum7 = (a) => a.reduce((x, y) => x + y, 0);
      const pets = safe(() => (typeof visPets === 'function') ? visPets() : (S.pets || []), S.pets || []) || [];
      const chips = `<div class="sf-pets" role="group" aria-label="아이 선택">${pets.map(p => `<button type="button" class="sf-pc${p.id === S.activePetId ? ' on' : ''}" data-act="pet-switch" data-v="${esc(p.id)}"${p.id === S.activePetId ? ' aria-pressed="true"' : ' aria-pressed="false"'}><i aria-hidden="true">${esc(String(p.name || '').trim().charAt(0) || '·')}</i><span>${esc(p.name || '')}</span></button>`).join('')}<button type="button" class="sf-pc sf-pc-m" data-act="pet-picker" aria-label="프로필 추가 · 관리"><i aria-hidden="true">＋</i><span>프로필</span></button></div>`;
      const parts = [['밥·간식', feedN, 'var(--sf-c1)'], ['물', wN, 'var(--sf-c2)'], ['산책', wkN, 'var(--sf-c3)'], ['배변', pN, 'var(--sf-c4)']];
      const R0 = 48, CC = 2 * Math.PI * R0; let off = 0, segs = '';
      if (total > 0) parts.forEach(q => { const len = CC * q[1] / total; if (len > 0) segs += `<circle cx="60" cy="60" r="48" fill="none" stroke="${q[2]}" stroke-width="16" stroke-dasharray="${len.toFixed(1)} ${CC.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; off += len; });
      const donut = `<svg class="sf-donut" width="112" height="112" viewBox="0 0 120 120" role="img" aria-label="${esc(parts.map(q => q[0] + ' ' + q[1] + '건').join(', '))}"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--u-hair,rgba(127,127,127,.2))" stroke-width="16"/>${segs}</g></svg>`;
      const row = (attr, icon, c, name, val, unit, p, subTxt) => `<button type="button" class="sf-row sf-tile" ${attr} style="--c:var(--sf-${c})" aria-label="${esc(name + ' ' + val + unit + ' · ' + String(subTxt).replace(/<[^>]*>/g, ''))}"><span class="sf-rh"><span class="sf-ico">${ic(icon)}</span><b>${name}</b><span class="sf-rv">${val}<small>${unit}</small></span></span><span class="sf-bar" aria-hidden="true"><i style="width:${p}%"></i></span><span class="sf-rs">${subTxt}</span></button>`;
      try { gsPub(); } catch (eG) {}
      const rest = `${recent()}${safe(() => (window.DS_PET_GROOM && window.DS_PET_GROOM.heroHtml) ? window.DS_PET_GROOM.heroHtml() : '', '')}${al ? `<div class="sf-chips">${al}</div>` : ''}`;
      void chips; void vax;   /* 접종 지남 칩은 아래 알림 카드와 겹쳐 뺌(2026-11-23 UX 점검 — 같은 경고는 한 곳에만) */
       /* 아이 칩은 탭 줄 위 #sf-petbar 로 옮김(2026-11-20) */
      return `
  ${quick()}
  <section class="sf-sum" aria-label="오늘 한눈에" data-fold-label="오늘 요약">
    ${donut}
    <div class="sf-st"><span class="sf-sk">${esc(S.pet.name)}의 오늘 기록${sub ? ' · ' + sub : ''}</span><b class="sf-sb">${total}<small>건</small></b>
      ${(st.hits && st.hits.length) ? `<details class="sf-stx"><summary class="sf-state ${st.tone}">${ic(st.icon)}<span><b>${st.label}</b>${st.why ? ' · ' + esc(st.why) : ''} <u>성분 보기</u></span></summary>
        <div class="sf-exl">${st.hits.map(h => `<button type="button" class="sf-exr" data-act="scan-focus" data-v="${esc(h.name)}"><span class="sf-alc ${h.pct >= 60 ? 'hi' : h.pct >= 30 ? 'mid' : 'lo'}">${esc(h.name)}<small>${h.pct}%</small></span><span class="sf-exn">${h.recs.slice(0, 3).map(esc).join(' · ')}${h.recs.length > 3 ? ' 외 ' + (h.recs.length - 3) + '건' : ''}</span></button>`).join('')}
        <p class="sf-aln">설정에 등록한 알러지와 겹친 성분입니다. 누르면 그 성분이 든 기록을 찾아 줍니다.</p></div></details>`
        : `<span class="sf-state ${st.tone}">${ic(st.icon)}<span><b>${st.why ? esc(st.why) : st.label}</b></span></span>`}</div>
  </section>
  ${safe(todo, '')}
  ${safe(() => (window.DS_WHO && S.activePetId) ? window.DS_WHO.costCard('pet:' + S.activePetId) : '', '')}
  <div class="sf-rows">
    ${row('data-act="route" data-v="food"', 'bowl', 'c1', '밥·간식', feedN, '번', pct(feedN, feed7), ts.kcal != null ? '오늘 ' + ts.kcal + 'kcal · 최근 7일 ' + sum7(feed7) + '번' : '최근 7일 ' + sum7(feed7) + '번')}
    ${row('data-act="route" data-v="water"', 'drop', 'c2', '물', ts.has ? wMl : 0, 'ml', ts.goal ? Math.max(wMl > 0 ? 6 : 0, Math.min(100, wPct)) : pct(wMl, w7), ts.goal ? '하루 목표 ' + ts.goal + 'ml 가운데 ' + wPct + '%' : '물 목표를 정하면 얼마나 마셨는지 함께 보여 드립니다')}
    ${row('data-act="route" data-v="activity"', 'walk', 'c3', '산책', wk.toFixed(1), 'km', pct(wk, wk7), '오늘 ' + wkN + '번 · 최근 7일 ' + sum7(wk7).toFixed(1) + 'km')}
    ${row('data-act="route" data-v="excreta"', 'leaf', 'c4', '배변', pN, '번', pct(pN, p7), '대변 ' + poN + '번 · 소변 ' + peN + '번')}
  </div>
  ${rest.trim() ? `<section class="sf-hero" aria-label="최근 기록과 챙길 일">${rest}</section>` : ''}`;
    } catch (e) { try { console.warn('[care-home]', e && e.message); } catch (x) {} return ''; }
  }
  /* 자세한 분석 카드는 접어 두고, 필요할 때만 펼쳐요(펼침 상태는 이 기기에 기억) */
  function fold(key, title, hint, html) {
    if (!html) return '';
    let open = false; try { open = localStorage.getItem('pet.fold.' + key) === '1'; } catch (e) {}
    return `<details class="sf-fold" data-fold="${key}"${open ? ' open' : ''}><summary><span class="sf-ft"><b>${esc(title)}</b><small>${esc(hint)}</small></span><i class="sf-chev" aria-hidden="true"></i></summary>${html}</details>`;
  }
  document.addEventListener('click', function (e) {
    const m = e.target.closest && e.target.closest('[data-rc],[data-rcmore]'); if (!m) return;
    if (m.hasAttribute('data-rcmore')) { const ul = m.closest('ul'); if (ul) ul.classList.add('sf-rall'); m.parentNode.remove(); return; }
    const li = m.closest('.sf-rc'), ra = li && li.querySelector('.sf-ra'); if (!ra) return;
    const on = ra.hidden; ra.hidden = !on; m.setAttribute('aria-expanded', on ? 'true' : 'false'); li.classList.toggle('op', on);
  });
  document.addEventListener('toggle', function (e) {
    const d = e.target; if (!d || !d.matches || !d.matches('details.sf-fold,details.sf-al,details.sf-rcf,details.sf-dmore')) return;
    try { localStorage.setItem('pet.fold.' + d.dataset.fold, d.open ? '1' : '0'); } catch (x) {}
  }, true);
  /* 최근 기록 한눈에(2026-11-16 대표 지적 「Pet 내역 보는 게 너무 복잡하다, 등록·관리·수정이 쉬워야」):
     밥·물·산책·대변·소변·행동 기록을 지난 3일치 시간순으로 한 목록에 모으고, 줄마다 「수정」「삭제」를 바로 붙입니다.
     수정·삭제는 각 기록 화면에 이미 있는 동작을 그대로 부릅니다(새 저장 방식 없음 — 삭제도 그 화면과 똑같이 두 번 묻고 지움). */
  /* 새 틀(galog-shell.js) — 「오늘」 대상 칸 · 기록 탭이 읽는 이 기기 안 요약. 종류 · 시각 · 숫자만(메모 · 약 이름 · 병원 이름 넣지 않음) */
  function gsPub() {
    try {
      if (!window.GS || !GS.pub || !S.pet || !S.activePetId) return;
      /* 2026-11-28 대표 「아이마다 다르게 뜸 · 이름이 안 뜸」: 지금 고른 아이만이 아니라 모든 아이를 같은 모양으로 남김(다른 아이 기록은 S.store 에 있음) */
      (Array.isArray(S.pets) && S.pets.length ? S.pets : [S.pet]).forEach((pp) => { try { gsOne(pp); } catch (e1) {} });
      try { if (Array.isArray(S.pets) && S.pets.length) GS.keep('pet', S.pets.filter(p => !(window.PetVis && !window.PetVis.on(p))).map(p => p.id)); } catch (e) {}
    } catch (e) {}
  }
  function gsOne(PET) {
    {
      const cur = PET.id === S.activePetId || PET === S.pet, D = cur ? S : ((S.store || {})[PET.id] || {});   /* 기록 칸이 아직 없는 아이도 0 으로 남김(빠지지 않게) */
      if (window.PetVis && !window.PetVis.on(PET)) return;
      const tm = (x) => new Date(x).getTime(), T0 = new Date(new Date().toDateString()).getTime(), cut = Date.now() - 31 * 864e5, F = [];
      const add = (t, l, v, g, a) => { if (isFinite(t) && t >= cut) F.push({ t, l, v, g, a }); };
      (D.logs || []).forEach(l => add(tm(l.ts), '밥·간식', [l.name, l.grams ? l.grams + 'g' : l.amount ? l.amount + (l.unit || '') : ''].filter(Boolean).join(' · '), 'e', `data-act="edit-log" data-id="${esc(l.id)}"`));
      (D.waters || []).forEach(w => add(tm(w.ts), '물', (Number(w.ml) || 0) + 'ml', 'e', `data-iact="w-edit" data-v="${esc(w.id)}"`));
      (D.walks || []).forEach(w => add(tm(w.start || w.end), '산책', [w.durationMin ? Math.round(w.durationMin) + '분' : '', w.distanceKm ? Number(w.distanceKm).toFixed(1) + 'km' : ''].filter(Boolean).join(' · '), 'w', `data-act="walk-note" data-v="${esc(w.id)}"`));
      (D.poops || []).forEach(x => add(tm(x.ts), '대변', [x.color, x.diarrhea || Number(x.shape) >= 6 ? '무름' : ''].filter(Boolean).join(' · '), 'h', `data-act="h-poop-edit" data-v="${esc(x.id)}"`));
      (D.pees || []).forEach(x => add(tm(x.ts), '소변', x.color || '', 'h', `data-act="h-pee-edit" data-v="${esc(x.id)}"`));
      (D.medLogs || []).forEach(x => { if (x.st === 'given') add(tm(x.ts), '투약', '', 'h', 'data-act="route" data-v="meds"'); });
      (D.visits || []).forEach(x => add(tm(x.date), '병원', '', 'h', 'data-act="route" data-v="visits"'));
      (D.weights || []).forEach(x => add(tm(x.ts || x.date), '몸무게', x.kg ? x.kg + 'kg' : '', 'h', 'data-act="route" data-v="health"'));
      (D.behaviors || []).forEach(x => add(tm(x.ts), '행동', x.kind || '', 'c', 'data-bh="history"'));
      (D.grooms || []).forEach(x => add(tm(x.ts || x.date), '그루밍', x.kind || '', 'c', 'data-act="route" data-v="groom"'));
      const td = (a, f) => (a || []).filter(x => tm(f(x)) >= T0);
      const wk = td(D.walks, w => w.start || w.end), lg = td(D.logs, l => l.ts), wa = td(D.waters, w => w.ts), po = td(D.poops, x => x.ts), pe = td(D.pees, x => x.ts);
      const gr = lg.reduce((a, l) => a + (Number(l.grams) || 0), 0), ml = wa.reduce((a, w) => a + (Number(w.ml) || 0), 0);
      const age = (() => { const b = PET.birth ? new Date(PET.birth) : null; if (!b || !isFinite(b)) return ''; const m = (new Date().getFullYear() - b.getFullYear()) * 12 + new Date().getMonth() - b.getMonth(); return m >= 24 ? Math.floor(m / 12) + '살' : Math.max(0, m) + '개월'; })();
      const wt = PET.weight ? PET.weight + 'kg' : '';
      let chk = []; if (cur) try { chk = (window.DS_PET_MEDS && DS_PET_MEDS.today ? DS_PET_MEDS.today() : []).filter(x => !x.done).slice(0, 2).map(x => ({ l: (x.tl || x.t) + ' 투약', s: '누르면 투약 완료로 체크', a: `data-act="med-give" data-v="${esc(x.id)}" data-t="${esc(x.t)}"` })); } catch (e) { chk = []; }
      let lab = ''; try { lab = (SPECIES[PET.species] || {}).label || ''; } catch (e) {}
      GS.pub('pet', PET.id || S.activePetId, { cur: cur, name: PET.name || (cur && S.pet.name) || '반려동물', sub: [lab, age, wt].filter(Boolean).join(' · '), ro: !!(PET.own && PET.mode === 'view'),
        tiles: [{ l: '산책', v: Math.round(wk.reduce((a, w) => a + (Number(w.durationMin) || 0), 0)) + '분', s: wk.length + '회', q: 'data-act="walk-start"' }, { l: '밥·간식', v: lg.length + '회', s: gr ? gr + 'g' : '', q: 'data-act="quick-add"' },
          { l: '물', v: wa.length + '회', s: ml ? ml + 'ml' : '', q: 'data-iact="w-add"' }, { l: '배변', v: (po.length + pe.length) + '회', s: po.some(x => x.diarrhea || Number(x.shape) >= 6) ? '무른 변 있음' : '대변 ' + po.length + ' · 소변 ' + pe.length, q: 'data-act="h-poop-add"' }],
        chk, groups: [['e', '먹고 마시기'], ['w', '산책 · 활동'], ['h', '건강'], ['c', '돌봄 · 행동']], feed: F,
        stats: GS.days ? [   /* 통계 칸(2026-11-28): 날마다 합 · 그날 마지막 값 — 숫자만 */
          { l: '산책', u: '분', d: GS.days(D.walks, w => w.start || w.end, w => Number(w.durationMin) || 0) },
          { l: '밥·간식', u: '회', d: GS.days(D.logs, l => l.ts, () => 1) },
          { l: '물', u: 'ml', d: GS.days(D.waters, w => w.ts, w => Number(w.ml) || 0) },
          { l: '배변', u: '회', d: GS.days((D.poops || []).concat(D.pees || []), x => x.ts, () => 1) },
          { l: '몸무게', u: 'kg', a: 'last', d: GS.days(D.weights, x => x.ts || x.date, x => Number(x.kg) || null, 'last') }
        ] : undefined });
    }
  }
  function recent() {
    try {
      const from = Date.now() - 3 * 864e5, R = [], tm = (x) => new Date(x).getTime();
      const hm = (d) => { d = new Date(d); return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
      (S.logs || []).forEach(l => { if (tm(l.ts) >= from) R.push([tm(l.ts), 'bowl', '밥·간식', esc([l.name, l.amount ? l.amount + (l.unit || '') : '', l.grams ? l.grams + 'g' : ''].filter(Boolean).join(' · ')), `data-act="edit-log" data-id="${l.id}"`, `data-act="del-log" data-id="${l.id}"`]); });
      (S.waters || []).forEach(w => { if (tm(w.ts) >= from) R.push([tm(w.ts), 'drop', '물', (Number(w.ml) || 0) + 'ml', `data-iact="w-edit" data-v="${w.id}"`, `data-iact="w-del" data-v="${w.id}"`]); });
      (S.walks || []).forEach(w => { const t = tm(w.start || w.end); if (t >= from) R.push([t, 'walk', '산책', [w.durationMin ? Math.round(w.durationMin) + '분' : '', w.distanceKm ? Number(w.distanceKm).toFixed(1) + 'km' : ''].filter(Boolean).join(' · '), `data-act="walk-note" data-v="${w.id}"`, `data-act="walk-del" data-v="${w.id}"`]); });
      (S.poops || []).forEach(p => { if (tm(p.ts) >= from) R.push([tm(p.ts), 'leaf', '대변', esc(p.color || ''), `data-act="h-poop-edit" data-v="${p.id}"`, `data-act="h-poop-del" data-v="${p.id}"`]); });
      (S.pees || []).forEach(p => { if (tm(p.ts) >= from) R.push([tm(p.ts), 'drop', '소변', esc(p.color || ''), `data-act="h-pee-edit" data-v="${p.id}"`, `data-act="h-pee-del" data-v="${p.id}"`]); });
      (S.behaviors || []).forEach(b => { if (tm(b.ts) >= from) R.push([tm(b.ts), 'paw', '행동', esc([b.kind, (b.parts || []).join('·')].filter(Boolean).join(' · ')), `data-bh="history"`, `data-bh="del" data-id="${b.id}"`]); });
      if (!R.length) return '';
      R.sort((a, b) => b[0] - a[0]);
      /* 2026-11-23 UX 점검(「강조 · 단추는 줄이고 필요할 때 보여 줌」): 줄마다 늘 보이던 수정 · 삭제 단추 20개를 감추고,
         줄을 누르면 그 줄 아래에 수정 · 삭제가 나옵니다. 처음엔 5줄, 나머지는 「더 보기」로. 동작은 예전 것을 그대로 부릅니다. */
      const rows = R.slice(0, 10).map((r, i) => `<li class="sf-rc${i >= 5 ? ' sf-rmore' : ''}"><button type="button" class="sf-rmain" data-rc aria-expanded="false"><span class="sf-ico">${ic(r[1])}</span><span class="sf-rt"><b>${r[2]}</b><small>${hm(r[0])}${r[3] ? ' · ' + r[3] : ''}</small></span><i class="sf-rchev" aria-hidden="true"></i></button><span class="sf-ra" hidden><button type="button" class="btn btn-line btn-sm" ${r[4]}>수정</button><button type="button" class="btn btn-line btn-sm sf-rdel" ${r[5]} aria-label="${r[2]} 기록 삭제">삭제</button>${(() => { try { const id = (/data-(?:id|v)="([^"]+)"/.exec(r[4]) || [])[1]; return window.DS_CARENOTE && id && S.accountId ? DS_CARENOTE.btn('pet', S.accountId, r[1] + ':' + id, r[2] + ' 기록') : ''; } catch (e) { return ''; } })()}</span></li>`).join('')
        + (Math.min(R.length, 10) > 5 ? `<li class="sf-rmb"><button type="button" class="sf-rmbtn" data-rcmore>${Math.min(R.length, 10) - 5}건 더 보기</button></li>` : '');
      /* 2026-11-22 대표 지시: 펼치고 숨길 수 있게 — 처음은 펼침, 접으면 이 기기에 기억 */
      let rOpen = true; try { rOpen = localStorage.getItem('pet.fold.recent') !== '0'; } catch (e) {}   /* 2026-11-23 대표 「대시보드는 한 줄 기록 · 자주 찾는 중심」: 처음은 접음 */
      return `<section class="sf-recent" data-ds-new="2026-11-16" aria-label="최근 기록"><details class="sf-rcf" data-fold="recent"${rOpen ? ' open' : ''}><summary><h3 class="sf-do-t" data-fold-label="최근 기록">최근 3일 기록 <small>${R.length}건</small></h3><span class="sf-rcf-t" aria-hidden="true"><span class="o">숨기기</span><span class="c">펼치기</span></span></summary><ul>${rows}</ul>${R.length > 30 ? '<p class="tiny muted">최근 30개까지 보여 드립니다. 더 지난 기록은 위 칸을 누르면 볼 수 있습니다.</p>' : ''}</details></section>`;
    } catch (e) { return ''; }
  }
  /* 원탭 기록 줄 + 시작 3단계 + 백업 안내 (새 데이터를 만들지 않고, 이미 있는 기록 동작으로 연결만 합니다) */
  const BK = 'pet.bk.last', BKS = 'pet.bk.snooze';
  function lsg(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  /* 큰 단추 첫 화면(2026-11-13 대표 지시): 휴대폰을 잘 몰라도 찾을 수 있게, 할 일을 글자로 적은 큰 단추로 모았습니다.
     기록 단추는 누르면 지금 시각으로 바로 기록하고, 아래 넷은 그 화면으로 갑니다. */
  /* 오늘 할 일(2026-11-22 대표 지시 「맞춤 케어 메뉴를 대시보드에 · 체크리스트처럼 투약까지 오늘 해야 할 기록을 다 같이」):
     ① 오늘 기록(밥 · 물 · 산책 · 배변 — 오늘 기록이 있으면 저절로 체크, 없으면 누르면 그 기록 창) ② 투약(정해 둔 시각마다 — 누르면 「투약 완료」, 체크된 줄은 「취소」)
     ③ 그루밍 주기가 지난 것 ④ 설정의 맞춤 케어 메뉴(직접 체크 — 산책 · 배변처럼 기록으로 알 수 있는 항목은 기록이 있으면 저절로 체크). 새 데이터를 만들지 않고 이미 있는 기록 · 체크만 씁니다. */
  function todo() {
    if (!window.S || !S.pet) return '';
    const k = day(), on = (arr, f) => (arr || []).filter(x => day(new Date(f(x))) === k);
    const nLog = on(S.logs, l => l.ts).filter(l => l.type !== '약' && l.type !== '영양제').length, nW = on(S.waters, w => w.ts).length,
      nWalk = on(S.walks, w => w.start || w.end).length, nPo = on(S.poops, x => x.ts).length + on(S.pees, x => x.ts).length;
    const care = safe(() => window.PetCare ? PetCare.items() : [], []) || [], st = (S.care && S.care[k]) || {};
    const AUTO = { walk: [nWalk, '산책'], stool: [nPo, '배변'], litter: [nPo, '배변'], poop: [nPo, '배변'] };
    const has = (key) => care.some(c => c.k === key);
    const R = [];   /* [done, 제목, 작은 글, 누를 때 속성, 종류] */
    R.push([nLog > 0, '밥 · 간식 기록', nLog ? '오늘 ' + nLog + '번 기록했습니다' : '아직 기록이 없습니다', 'data-act="quick-add"', 'bowl']);
    R.push([nW > 0, '물 기록', nW ? '오늘 ' + nW + '번 기록했습니다' : '아직 기록이 없습니다', 'data-act="route" data-v="water"', 'drop']);
    if (!has('walk') && (S.pet.species === 'dog' || (S.walks || []).length)) R.push([nWalk > 0, '산책', nWalk ? '오늘 ' + nWalk + '번 다녀왔습니다' : '아직 기록이 없습니다', 'data-act="route" data-v="activity"', 'walk']);
    if (!has('stool') && !has('litter') && !has('poop')) R.push([nPo > 0, '배변 기록', nPo ? '오늘 ' + nPo + '번 기록했습니다' : '아직 기록이 없습니다', 'data-act="h-poop-add"', 'leaf']);
    (safe(() => window.DS_PET_MEDS && DS_PET_MEDS.today ? DS_PET_MEDS.today() : [], []) || []).forEach(m => {
      R.push([m.done, m.tl + ' ' + m.name + (m.dose ? ' ' + m.dose : ''), m.done ? '투약 완료 · ' + m.at : '누르면 투약 완료로 기록합니다', m.done ? `data-act="med-undo" data-v="${esc(m.logId)}"` : `data-act="med-give" data-v="${esc(m.id)}" data-t="${esc(m.t)}"`, 'pill']);
    });
    (safe(() => window.DS_PET_GROOM && DS_PET_GROOM.due ? DS_PET_GROOM.due() : [], []) || []).forEach(g => R.push([false, g.label, g.txt, 'data-act="route" data-v="groom"', 'comb']));
    care.forEach(c => {
      const a = AUTO[c.k], auto = a && a[0] > 0, done = !!st[c.k] || auto;
      R.push([done, c.label, auto ? '오늘 ' + a[1] + ' 기록이 있습니다' : (c.hint || (c.custom || /^c/.test(c.k) ? '직접 추가한 항목' : '')), auto ? '' : `data-act="toggle-care" data-k="${esc(c.k)}"`, 'shield']);
    });
    /* 가계부 홈 「해야 할 일」에 남은 것을 종류별 개수로만 알림(이 기기에만 · 약 이름 없음, 2026-11-26 대표 지시) */
    safe(() => { if (window.DS_CROSS && DS_CROSS.todo) { const left = {}; R.forEach(r => { if (!r[0]) left[r[4]] = (left[r[4]] || 0) + 1; }); DS_CROSS.todo('pet', S.activePetId || (S.pet && S.pet.id) || 'p', { d: k, left: left, name: S.pet.name || '' }); } }, 0);
    if (!R.length) return '';
    const done = R.filter(r => r[0]).length, pct = Math.round(done / R.length * 100);
    let open = true; try { open = localStorage.getItem('pet.fold.todo') !== '0'; } catch (e) {}   /* 처음엔 펼쳐 둠(2026-11-23 대표 「기능이 숨어 있다」) — 접으면 이 기기에 기억 */
    const row = r => `<li><button type="button" class="sf-td${r[0] ? ' on' : ''}" ${r[3] || 'disabled'} aria-pressed="${r[0]}"><span class="sf-tdc" aria-hidden="true"><svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6.2 4.7 9 10 3"/></svg></span><span class="sf-tdt"><b>${esc(r[1])}</b>${r[2] ? `<small>${esc(r[2])}</small>` : ''}</span><span class="sf-ico">${ic(r[4])}</span></button></li>`;
    return `<section class="sf-todo" data-ds-new="2026-11-22" aria-label="오늘 할 일"><details class="sf-rcf" data-fold="todo"${open ? ' open' : ''}><summary><h3 class="sf-do-t" data-fold-label="오늘 할 일">${esc(sp().label || '')} 맞춤 케어 · 오늘 할 일 <small>${done}/${R.length}</small></h3><span class="sf-rcf-t" aria-hidden="true"><span class="o">숨기기</span><span class="c">펼치기</span></span></summary>
      <div class="sf-tdbar" aria-hidden="true"><i style="width:${pct}%"></i></div><ul class="sf-tdl" data-no-help>${R.map(row).join('')}</ul>
      <p class="sf-aln">기록이 있으면 저절로 체크됩니다. 맞춤 케어 항목은 <button type="button" class="linkbtn" data-act="route" data-v="profile">설정</button>에서 켜고 끄거나 직접 추가할 수 있습니다.</p></details></section>`;
  }
  function quick() {
    const B = (attr, icon, t, d) => `<button class="sf-big" ${attr} data-rsic="${icon}"><span class="sf-ico">${ic(icon)}</span><span class="sf-bt"><b>${t}</b><small>${d}</small></span></button>`;
    /* 이어서 하기(2026-11-13): 마지막으로 누른 큰 단추를 이 기기에 기억해 맨 위에 다시 보여 줍니다(기능 이름·시각만) */
    let rs = '';
    try {
      const r = JSON.parse(localStorage.getItem('ds.resume.pet') || 'null');
      if (r && r.a && r.l) {
        const days = Math.floor((Date.now() - (+r.t || 0)) / 864e5), when = days <= 0 ? '오늘' : days === 1 ? '어제' : days + '일 전';
        rs = `<button class="sf-big sf-resume" ${r.a}><span class="sf-ico">${ic(r.i || 'paw')}</span><span class="sf-bt"><b>${esc(/ (?:적기|기록)$/.test(r.l) ? r.l.replace(/ (?:적기|기록)$/, ' 이어서 기록') : r.l + ' 이어서 하기')}</b><small>${when} 마지막으로 쓰셨습니다</small></span></button>`;
      }
    } catch (e) {}
    /* 자주 찾는 순서(2026-11-20 대표 「자주 찾는 넣어 주라 · 돌봄이랑 가계부랑 공통인 건 동시에」): 가계부와 같게, 이 기기에서 많이 누른 단추가 앞으로(같으면 원래 차례) */
    const L = [
      ['data-act="walk-start"', 'walk', '산책 시작', '누르면 시간과 거리를 잽니다', true],
      [S.actActive ? 'data-act="act-open"' : 'data-act="act-pick" data-ds-new="2026-11-22"', 'hosp', '외부 활동 시작', S.actActive ? esc(S.actActive.type) + ' 중' : '병원 · 미용 · 놀이터'],
      ['data-act="quick-add"', 'bowl', '밥·간식 기록', '먹은 것'],
      ['data-iact="w-quick"', 'drop', '물 기록', '누르면 바로 기록'],
      ['data-act="h-poop-add"', 'leaf', '대변 기록', '모양·색'],
      ['data-act="h-pee-add"', 'pee', '소변 기록', '양·색'],
      ['data-bh="open" data-ds-new="2026-11-15"', 'paw', '행동 기록', '긁기·핥기·문지르기'],
      ['data-act="route" data-v="meds"', 'pill', '약 기록', '투약 확인'],
      ['data-act="route" data-v="groom"', 'comb', '그루밍 기록', '목욕·양치·빗질·발톱'],
      ['data-tr="add" data-ds-new="2026-11-26"', 'paw', '훈련 기록', '앉아 · 기다려 · 배변'],
      ['data-act="route" data-v="health"', 'needle', '접종·몸무게', '일정과 기록'],
      ['data-act="route" data-v="visits"', 'hosp', '병원 기록', '다녀온 병원'],
      /* 2026-11-23 대표 「빈칸 채울 만한 것 · 겹치지 않는 걸로」: 화면 안쪽에만 있던 기능 다섯을 단추로 */
      ['data-act="add-walk"', 'pen', '지난 산책 입력', '시간 · 거리 직접'],
      ['data-ws="open"', 'alert', '산책 중 특이사항', '절음 · 주워 먹음'],
      ['data-act="h-utest-add"', 'ph', '소변 pH 검사', '시험지 · 기기 값'],
      ['data-ck="add" data-ds-new="2026-11-26"', 'chart', '종합검진 결과', '결과지 붙여 넣기'],
      ['data-act="allergy-newver"', 'shield', '알러지 검사 결과', '새 검사 등록'],
      /* 고를 수 있는 다른 기능(2026-11-23 대표 「있는 기능을 묶음별로 고르게」) — 「편집」에서 고름 */
      ['data-act="route" data-v="food"', 'bowl', '급여·칼로리', '칼로리 계산'],
      ['data-act="route" data-v="scan"', 'eye', '성분 분석', '사료 · 간식 성분'],
      ['data-act="route" data-v="excreta"', 'list', '배변 기록 목록', '대변 · 소변 · pH'],
      ['data-act="route" data-v="activity"', 'list', '산책 기록', '지난 산책 · 코스'],
      ['data-act="route" data-v="report"', 'chart', '건강 보고서', '흐름 그래프'],
      ['data-act="add-weight"', 'scale', '몸무게 기록', '체중'],
      ['data-act="log-advice"', 'eye', '내 기록 점검', '최근 7일 요약'],
      ['data-act="route" data-v="train"', 'list', '훈련 기록 목록', '훈련별 결과']
    ];
    const sorted = window.DS_QUICK ? DS_QUICK.order('care.quick.use', L) : L;   /* 가계부 · 다이어리 공통(datasmith-quick.js) */
    const one = (x) => x[4] ? `<button class="sf-big sf-big-main" data-qu="${esc(x[0])}" ${x[0]} data-rsic="${x[1]}"><span class="sf-ico">${ic(x[1])}</span><span class="sf-bt"><b>${x[2]}</b><small>${x[3]}</small></span></button>` : B(`data-qu="${esc(x[0])}" ` + x[0], x[1], x[2], x[3]);
    return `${window.DS_QUICK ? (DS_QUICK.head2 ? DS_QUICK.head2('care.quick.use', 'sf-qh') : DS_QUICK.head('sf-qh')) : ''}<div class="sf-do" data-ds-new="2026-11-13">${rs}<h3 class="sf-do-t">무엇을 기록하시겠습니까?</h3>
      ${(() => {   /* 2026-11-23 대표 「카테고리별로 정리」 · 「기본값 + 묶음마다 고르기 · 한 줄당 3개 · 묶음마다 색」(가계부와 같이): 묶음 차례 · 자리 고정, 묶음 안에서만 자주 누른 순 */
        const k = (a) => a.replace(/ data-ds-new="[^"]*"/, '').replace('data-act="act-open"', 'data-act="act-pick"');
        const G = [['하루 기록', 'var(--sf-c1,#8A6416)', ['data-act="quick-add"', 'data-act="h-poop-add"', 'data-act="h-pee-add"'], ['data-iact="w-quick"', 'data-act="route" data-v="food"', 'data-act="route" data-v="scan"', 'data-act="route" data-v="excreta"']],
          ['산책 · 외출', 'var(--sf-c3,#A8432F)', ['data-act="walk-start"', 'data-act="act-pick"', 'data-act="add-walk"'], ['data-ws="open"', 'data-act="route" data-v="activity"']],
          ['건강', 'var(--sf-c4,#8C4A5E)', ['data-act="route" data-v="meds"', 'data-act="route" data-v="health"', 'data-act="route" data-v="visits"'], ['data-act="h-utest-add"', 'data-ck="add"', 'data-act="route" data-v="report"', 'data-act="add-weight"']],
          ['돌봄 · 행동', 'var(--sf-c2,#3C5A73)', ['data-bh="open"', 'data-act="route" data-v="groom"', 'data-tr="add"'], [ 'data-act="route" data-v="train"', 'data-act="allergy-newver"', 'data-act="log-advice"']]];
        if (window.DS_QUICK && DS_QUICK.reg) DS_QUICK.reg('care.quick.use', { G: () => G, list: () => sorted, keyOf: (x) => k(x[0]), bk: (x) => x[0], redraw: () => { try { render(); } catch (e) {} } });
        const paint = (g) => (h) => h.replace(/^<button /, `<button style="--qc:${g.color}" `);
        const D4 = ['data-act="quick-add"', 'data-act="walk-start"', 'data-act="route" data-v="meds"', 'data-act="h-poop-add"'];
        if (window.DS_QUICK && DS_QUICK.four) {   /* 2026-11-25 리디자인: 대표 기능 4개 한 줄(「편집」으로 선택) */
          DS_QUICK.reg('care.quick.use', { G: () => G, list: () => sorted, keyOf: (x) => k(x[0]), bk: (x) => x[0], four: true, D4, redraw: () => { try { render(); } catch (e) {} } });
          const F4 = DS_QUICK.four('care.quick.use', sorted, G, (x) => k(x[0]), D4);
          return `<div class="sf-do-g gq4">${F4.map((o) => paint({ color: o.color })(one(o.x))).join('')}</div>${DS_QUICK.moreBtn ? DS_QUICK.moreBtn('care.quick.use') + DS_QUICK.hidden('care.quick.use', F4.map((o) => o.key)) : ''}${DS_QUICK.now ? DS_QUICK.now('care.quick.use', F4.map((o) => o.key)) : ''}`;
        }
        return window.DS_QUICK && DS_QUICK.picked ? DS_QUICK.picked('care.quick.use', sorted, G, (x) => k(x[0])).map((g) => DS_QUICK.gh(g.name, g.color) + `<div class="sf-do-g">${g.items.map((x) => paint(g)(one(x))).join('')}</div>`).join('') : `<div class="sf-do-g">${sorted.map(one).join('')}</div>`;
      })()}</div>`;
  }
  if (window.DS_QUICK) DS_QUICK.bind('care.quick.use', 'data-qu', '.sf-do');
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.sf-do .sf-big:not(.sf-resume)'); if (!b) return;
    const attr = ['data-act', 'data-iact', 'data-bh', 'data-v'].filter(k => b.hasAttribute(k)).map(k => `${k}="${b.getAttribute(k).replace(/"/g, '')}"`).join(' ');
    const l = (b.querySelector('.sf-bt b') || {}).textContent || '';
    const icon = I[b.getAttribute('data-rsic')] ? b.getAttribute('data-rsic') : 'paw';
    try { localStorage.setItem('ds.resume.pet', JSON.stringify({ a: attr, l: l.trim(), i: icon, t: Date.now() })); } catch (x) {}
  }, true);
  function guide() {
    try {
      if (!window.S || !S.pet) return '';
      const p = S.pet;
      const steps = [
        { t: '아이 프로필 입력', d: !!(p.breed || (Number(p.weight) > 0)), a: 'route', v: 'profile', hint: '품종·체중을 넣으면 알러지·물·칼로리가 자동으로 맞춰집니다' },
        { t: '첫 급여 기록', d: (S.logs || []).length > 0, a: 'quick-add', v: '', hint: '먹은 밥이나 간식을 한 번 남겨 보시길 바랍니다' },
        { t: '첫 산책 기록', d: (S.walks || []).length > 0, a: 'walk-start', v: '', hint: '산책 시작을 누르고 다녀오면 시간·거리가 자동으로 남습니다' }
      ];
      const n = steps.filter(x => x.d).length;
      let out = '';
      if (n < 3) {
        const nx = steps.find(x => !x.d);
        out += `<section class="sf-guide" aria-label="시작 안내"><div class="sf-gh"><b>${esc(petI(p.name))}와 시작하기</b><span>${n}/3 완료</span></div>
          <ul>${steps.map(x => `<li class="${x.d ? 'd' : ''}">${esc(x.t)}</li>`).join('')}</ul>
          <p>${n === 0 ? '세 가지만 해 두면 오늘 화면이 채워집니다.' : n === 1 ? '좋습니다. 하나 했습니다. 다음은 ' + esc(nx.t) + '입니다.' : '거의 다 왔습니다. 마지막은 ' + esc(nx.t) + '입니다.'} ${esc(nx.hint)}.</p>
          <button class="btn btn-primary btn-sm" data-act="${nx.a}"${nx.v ? ` data-v="${nx.v}"` : ''}>${esc(nx.t)}</button></section>`;
      }
      const recs = (S.logs || []).length + (S.walks || []).length + (S.poops || []).length + (S.waters || []).length;
      const last = Number(lsg(BK)) || 0, snz = Number(lsg(BKS)) || 0, now = Date.now();
      /* 닫음(2026-11-19 대표 지시 「자꾸 뜬다 · 없애 줘」): 대시보드의 백업 안내 띠를 띄우지 않습니다. 백업 받기는 설정 · 내 계정에 그대로 있습니다 */
      if (false && recs >= 10 && now - last > 7 * 864e5 && now > snz && (!window.DS_NUDGE || window.DS_NUDGE.take('backup'))) {
        const d = last ? Math.floor((now - last) / 864e5) + '일 전' : '아직 없습니다';
        out += `<section class="sf-guide sf-bk" aria-label="백업 안내" title="기록이 ${recs}건 쌓였습니다. 파일로 받아 두면 기기를 바꿔도 안전합니다. 일주일에 한 번 정도를 권합니다."><span class="sf-ico">${ic('doc')}</span><div class="sf-bkt"><b>백업 받기</b><span>기록 ${recs}건 · 마지막 ${d}</span></div><button class="btn btn-primary btn-sm" data-act="export">받기</button><button class="sf-bkx" data-sf="bk-later" aria-label="일주일 뒤에 다시 알림">✕</button></section>`;
      }
      return out;
    } catch (e) { return ''; }
  }
  document.addEventListener('click', function (e) {
    const b = e.target.closest('[data-sf="bk-later"]'); if (!b) return;
    try { localStorage.setItem(BKS, String(Date.now() + 7 * 864e5)); } catch (x) {}
    if (typeof render === 'function') render();
  });
  /* 리디자인 그림(2026-11-25 — 시안 「가록 리디자인 시안」): 기록 탭 맨 위 「오늘 요약 4칸 + 하루 타임라인」, 통계 맨 위 「대표 숫자 + 흐름 그래프 + 기록 달력」.
     이미 있는 기록만 읽고, 줄을 누르면 그 기록의 예전 수정 동작을 그대로 부릅니다(새 저장 없음). 판단은 말하지 않습니다. */
  const GC = { bowl: 'var(--sf-c1,#8A6416)', drop: 'var(--s-fam,#3C5A73)', walk: 'var(--sf-c3,#A8432F)', leaf: 'var(--sf-c4,#8C4A5E)', paw: 'var(--sf-c2,#3C5A73)' };
  const GI = { bowl: 'bowl', drop: 'drop', walk: 'walk', leaf: 'drop', paw: 'paw' };
  function dayItems(k) {
    const R = [], tm = (x) => new Date(x).getTime(), on = (x) => day(new Date(x)) === k;
    (S.logs || []).forEach(l => { if (on(l.ts)) R.push({ ms: tm(l.ts), k: 'bowl', title: l.type === '약' || l.type === '영양제' ? l.type : '밥·간식', sub: [l.name, l.amount ? l.amount + (l.unit || '') : '', l.grams ? l.grams + 'g' : ''].filter(Boolean).join(' · '), attrs: `data-act="edit-log" data-id="${l.id}"` }); });
    (S.waters || []).forEach(w => { if (on(w.ts)) R.push({ ms: tm(w.ts), k: 'drop', title: '물', sub: (Number(w.ml) || 0) + 'ml', attrs: `data-iact="w-edit" data-v="${w.id}"` }); });
    (S.walks || []).forEach(w => { const t = w.start || w.end; if (on(t)) R.push({ ms: tm(t), k: 'walk', title: '산책', sub: [w.durationMin ? Math.round(w.durationMin) + '분' : '', w.distanceKm ? Number(w.distanceKm).toFixed(1) + 'km' : ''].filter(Boolean).join(' · '), dur: w.durationMin ? Math.min(100, w.durationMin / 60 * 100) : 0, attrs: `data-act="walk-note" data-v="${w.id}"` }); });
    (S.poops || []).forEach(x => { if (on(x.ts)) R.push({ ms: tm(x.ts), k: 'leaf', title: '대변', sub: x.color || '', attrs: `data-act="h-poop-edit" data-v="${x.id}"` }); });
    (S.pees || []).forEach(x => { if (on(x.ts)) R.push({ ms: tm(x.ts), k: 'drop', title: '소변', sub: x.color || '', attrs: `data-act="h-pee-edit" data-v="${x.id}"` }); });
    (S.behaviors || []).forEach(b => { if (on(b.ts)) R.push({ ms: tm(b.ts), k: 'paw', title: '행동', sub: [b.kind, (b.parts || []).join('·')].filter(Boolean).join(' · '), attrs: 'data-bh="history"' }); });
    return R.sort((a, b) => b.ms - a.ms);
  }
  function grToday() {
    try {
      if (!window.GR || !window.S || !S.pet) return '';
      const k = day(), L = dayItems(k); if (!L.length) return '';
      const n = (key) => L.filter(x => x.k === key).length, wm = (S.walks || []).filter(w => day(new Date(w.start || w.end)) === k).reduce((a, w) => a + (Number(w.durationMin) || 0), 0);
      const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
      const sm = GR.sum4([{ n: '밥·간식', v: n('bowl') + '회', i: 'bowl', c: GC.bowl, attrs: 'data-act="route" data-v="log"' }, { n: '산책', v: wm ? Math.round(wm) + '분' : n('walk') + '회', i: 'walk', c: GC.walk, attrs: 'data-act="route" data-v="activity"' },
        { n: '물', v: (S.waters || []).filter(w => day(new Date(w.ts)) === k).reduce((a, w) => a + (Number(w.ml) || 0), 0) + 'ml', i: 'drop', c: GC.drop, attrs: 'data-act="route" data-v="water"' }, { n: '배변', v: n('leaf') + L.filter(x => x.title === '소변').length + '회', i: 'drop', c: GC.leaf, attrs: 'data-act="route" data-v="excreta"' }]);
      return `<div style="margin:0 0 14px">${GR.card('오늘 · ' + (new Date().getMonth() + 1) + '월 ' + new Date().getDate() + '일', '기록 ' + L.length + '건', sm + GR.tl(L.slice(0, 12).map(x => ({ t: hm(x.ms), ms: x.ms, i: GI[x.k], c: GC[x.k], title: x.title, sub: x.sub, dur: x.dur, attrs: x.attrs }))))}</div>`;
    } catch (e) { return ''; }
  }
  function grReport() {
    try {
      if (!window.GR || !window.S || !S.pet) return '';
      const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
      const wm = days.map(d => (S.walks || []).filter(w => day(new Date(w.start || w.end)) === day(d)).reduce((a, w) => a + (Number(w.durationMin) || 0), 0));
      const tot = wm.reduce((a, v) => a + v, 0), WD = ['일', '월', '화', '수', '목', '금', '토'];
      const hrs = Math.floor(tot / 60), mins = Math.round(tot % 60);
      const h = GR.hero({ k: '최근 7일 산책', v: tot ? (hrs ? hrs + '시간 ' : '') + (mins ? mins + '분' : '') : '기록 없음', chip: tot ? '하루 평균 ' + Math.round(tot / 7) + '분' : '', chipC: GC.walk, chart: tot ? GR.area(wm, GC.walk, days.map(d => WD[d.getDay()])) : '', attrs: 'data-act="route" data-v="activity"' });
      const now = new Date(), ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0'), cnt = {};
      const add = (t) => { const k = day(new Date(t)); if (k.slice(0, 7) === ym) cnt[k] = (cnt[k] || 0) + 1; };
      (S.logs || []).forEach(l => add(l.ts)); (S.waters || []).forEach(w => add(w.ts)); (S.walks || []).forEach(w => add(w.start || w.end)); (S.poops || []).forEach(x => add(x.ts)); (S.pees || []).forEach(x => add(x.ts));
      /* 2026-11-26 시안 「통계」: 원형 진행 3개(기록에 있는 날 수만 — 판단 없음) + 자주 먹은 것 순위 */
      const dset = (arr, f) => new Set((arr || []).map(f).filter(Boolean));
      const d7 = new Set(days.map(day)), today = now.getDate();
      const walkD = [...dset(S.walks, w => day(new Date(w.start || w.end)))].filter(k => d7.has(k)).length;
      const poopD = [...new Set([...dset(S.poops, x => day(new Date(x.ts))), ...dset(S.pees, x => day(new Date(x.ts)))])].filter(k => d7.has(k)).length;
      const recD = Object.keys(cnt).length;
      const rg = GR.rings([
        { n: '기록한 날', p: Math.round(recD / today * 100), c: 'var(--u-acc)', label: recD + '/' + today, s: '이번 달', attrs: 'data-act="route" data-v="log"' },
        { n: '산책한 날', p: Math.round(walkD / 7 * 100), c: GC.walk, label: walkD + '/7', s: '최근 7일', attrs: 'data-act="route" data-v="activity"' },
        { n: '배변 기록', p: Math.round(poopD / 7 * 100), c: GC.leaf, label: poopD + '/7', s: '최근 7일', attrs: 'data-act="route" data-v="health"' }]);
      const fc = {}; (S.logs || []).forEach(l => { const nm = String(l.name || '').trim(); if (!nm || day(new Date(l.ts)).slice(0, 7) !== ym) return; fc[nm] = (fc[nm] || 0) + 1; });
      const rk = GR.rank('자주 먹은 것', GR.mon(now.getMonth() + 1), Object.keys(fc).sort((a, b) => fc[b] - fc[a]).slice(0, 3).map((nm, i) => ({ n: nm, v: fc[nm], t: fc[nm] + '회', c: [GC.bowl, 'var(--u-acc)', GC.drop][i], attrs: 'data-act="route" data-v="log"' })));
      return `<div style="display:flex;flex-direction:column;gap:12px;margin:0 0 14px">${h}${rg}${rk}${GR.heat(GR.mon(now.getMonth() + 1) + ' 기록 달력', ym, (d) => cnt[d] || 0, 'var(--u-acc)', () => 'data-act="route" data-v="health"')}</div>`;
    } catch (e) { return ''; }
  }
  function grSet() {
    try {
      if (!window.GR || !window.S || !S.pet) return '';
      const alL = (typeof petAllergens === 'function' ? petAllergens() : (S.pet.allergies || [])).filter(a => typeof allergyPct !== 'function' || allergyPct(a) > 0).sort((a, b) => (typeof allergyPct === 'function' ? allergyPct(b) - allergyPct(a) : 0)), al = alL.length, meds = (S.meds || []).filter(m => !m.end || new Date(m.end) >= new Date()).length, vis = (S.visits || []).length, fd = (S.foods || []).length;
      const ws = (S.weights || []).slice().sort((a, b) => (dparse(b.date) - dparse(a.date)))[0];
      return `<div style="display:flex;flex-direction:column;gap:10px;margin:0 0 14px">${GR.head('건강 · 다이어리')}${GR.tiles([
        { i: 'heart', c: GC.walk, t: '알러지 · 주의 성분', v: al + '개', sub: al ? alL.slice(0, 2).map(a => typeof a === 'string' ? a : (a && (a.name || a.label || a.k)) || '').filter(Boolean).join(' · ') : '등록하면 성분 분석에 반영', attrs: 'data-act="route" data-v="scan"' },
        { i: 'pill', c: 'var(--s-plan,#3F4F86)', t: '약', v: meds + '개', sub: '투약 시각 · 기록', attrs: 'data-act="route" data-v="meds"' },
        { i: 'hosp', c: GC.leaf, t: '병원 기록', v: vis + '건', sub: '진료 · 비용', attrs: 'data-act="route" data-v="visits"' },
        { i: 'bowl', c: GC.bowl, t: '사료 · 간식', v: fd + '개', sub: ws ? '몸무게 ' + ws.kg + 'kg' : '칼로리 계산', attrs: 'data-act="route" data-v="food"' },
        { i: 'spark', c: 'var(--s-store,#8A6A1A)', t: 'AI로 한 번에 입력', v: '옮기기', sub: '엑셀 · 메모 · 사진', attrs: 'data-act="route" data-v="bulk"' }])}</div>`;   /* 2026-11-28 대표 「덜어내기」: 대시보드 단추에서 설정으로 */
    } catch (e) { return ''; }
  }
  return { hero, fold, quick, guide, grToday, grReport, grSet };
})();

/* 처음 열 때 app.js 가 이 파일보다 먼저 첫 화면을 그리면 「오늘 한눈에」 카드가 빠진 대시보드가 보였습니다(2026-11-19 점검) — 이 파일이 준비된 뒤 한 번만 다시 그립니다 */
(function () {
  /* 다시 그리기 전의 첫 화면(알러지 카드 등이 맨 위에 보이던 화면)이 잠깐 비치지 않게, 다시 그린 뒤에 보여 줍니다(2026-11-20 대표 지적 — index.html 의 sf-ok) */
  function show() { document.documentElement.classList.add('sf-ok'); }
  function again() { try { if (typeof S !== 'undefined' && S.route === 'today' && !document.querySelector('.sf-big') && typeof render === 'function') render(); } catch (e) {} show(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', again); else setTimeout(again, 0);
  setTimeout(again, 1500);
})();

/* 아이 프로필 줄은 맨 위(머리줄 아래 · 탭 줄 위)에 — 2026-11-20 대표 「프로필이 가장 위, 그다음 대시보드 — 그래야 안 헷갈림」 · 「돌봄이 가계부처럼」(가계부 공간 고르기 .spmode 와 같은 모양).
   어느 탭에서든 같은 자리에 보입니다. 누르면 지금처럼 그 아이로 바꿉니다(data-act="pet-switch"). */
(function () {
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
  function html() {
    try {
      if (typeof S === 'undefined' || !S.pets || !S.pets.length) return '';
      const pets = (typeof visPets === 'function' ? visPets() : S.pets) || [];
      /* 고르기 줄 단추 모양은 가계부 · 다이어리 공통(datasmith-pickbar.js) */
      const bar = window.DS_PICKBAR.html({ itemCls: 'sf-pc', wrap: true, items: pets.map((p) => ({ label: p.name || '', on: p.id === S.activePetId, attrs: `data-act="pet-switch" data-v="${esc(p.id)}"` })).concat(window.DS_PICKBAR.others ? window.DS_PICKBAR.others('pet') : []), add: { cls: 'sf-pc sf-pc-m', attrs: 'data-act="pet-picker"', aria: '프로필 추가 · 관리' } });
      if (!window.DS_PICKBAR.card) return bar;
      /* 모든 화면 같은 프로필 모듈(2026-11-28 대표 「이거 하나만 쓸 거야」) — datasmith-family.js topCard. 다른 반려동물은 이 화면 안에서, 다른 가족은 그 화면으로 */
      if (window.DS_FAMILY && DS_FAMILY.photo) DS_FAMILY.photo.pet = { can: (k) => (S.pets || []).some((x) => 'pet:' + x.id === k), pic: (k) => ((S.pets || []).find((x) => 'pet:' + x.id === k) || {}).photo || '',
        set: (k, d) => { const x = (S.pets || []).find((y) => 'pet:' + y.id === k); if (!x) return; x.photo = d; if (S.pet && S.pet.id === x.id) S.pet.photo = d; if (typeof window.save === 'function') window.save(); if (typeof window.render === 'function') window.render(); },
        del: (k) => { const x = (S.pets || []).find((y) => 'pet:' + y.id === k); if (!x) return; x.photo = ''; if (S.pet && S.pet.id === x.id) S.pet.photo = ''; if (typeof window.save === 'function') window.save(); if (typeof window.render === 'function') window.render(); } };
      if (window.DS_FAMILY && DS_FAMILY.topCard) { const pp = S.pet || {}; const u = DS_FAMILY.topCard({ cur: 'pet:' + S.activePetId, av: pp.photo ? `<img src="${esc(pp.photo)}" alt="">` : '', edit: { attrs: 'data-act="route" data-v="profile"', aria: (pp.name || '') + ' 프로필 수정 · 삭제', label: '수정' },
        same: (m) => (m.svc === 'pet' && pets.some((x) => 'pet:' + x.id === m.key) ? `data-act="pet-switch" data-v="${esc(m.key.slice(4))}"` : null),
        local: pets.filter((x) => x && x.id).map((x) => ({ key: 'pet:' + x.id, svc: 'pet', name: x.name || '반려동물', pic: x.photo || '', kind: ({ dog: '강아지', cat: '고양이' }[x.species] || '반려동물'), line: '', href: '/pet/?pet=' + encodeURIComponent(x.id) })),
        fallback: { key: 'pet:' + S.activePetId, svc: 'pet', name: pp.name || '', pic: pp.photo || '', kind: ({ dog: '강아지', cat: '고양이' }[pp.species] || '반려동물'), line: '', href: '/pet/?pet=' + encodeURIComponent(S.activePetId || '') } });
        if (u) return u; }
      /* 2026-11-25 리디자인: 프로필 카드(그림 · 이름 · 소개 · 수정 + 아래 고르기 줄) — 네 탭 같은 자리 */
      const p = S.pet || {}, b = p.birth ? new Date(p.birth) : null, now = new Date();
      let age = ''; if (b && !isNaN(b)) { const m = (now.getFullYear() - b.getFullYear()) * 12 + now.getMonth() - b.getMonth(); age = m >= 24 ? Math.floor(m / 12) + '살' : Math.max(0, m) + '개월'; }
      const kind = { dog: '강아지', cat: '고양이' }[p.species] || '';
      const w = (S.weights || []).slice().sort((x, y) => (String(y.date) > String(x.date) ? 1 : -1))[0];
      const av = p.photo ? `<img src="${esc(p.photo)}" alt="">` : (window.GR ? GR.icon('paw', 28) : '');
      const days = b && !isNaN(b) ? Math.floor((now - b) / 864e5) : 0;
      return window.DS_PICKBAR.card({ av, name: p.name || '', sub: [kind, p.breed && p.breed !== kind ? p.breed : '', age, w ? w.kg + 'kg' : (p.weight ? p.weight + 'kg' : '')].filter(Boolean).join(' · '), tags: days > 0 ? [`함께한 지 ${days.toLocaleString('ko-KR')}일째`] : [], edit: { attrs: 'data-act="route" data-v="profile"', aria: (p.name || '') + ' 프로필 수정 · 삭제' }, bar });
    } catch (e) { return ''; }
  }
  let last = null;
  function place() {
    const tabs = document.getElementById('ds-tabs'), auth = document.getElementById('auth');
    const h = (auth && auth.offsetParent) ? '' : html();
    if (window.DS_PICKBAR) { DS_PICKBAR.place('sf-petbar', 'sf-petbar', '아이 선택', h); return; }
    let bar = document.getElementById('sf-petbar'); if (!tabs || !h) { if (bar) bar.hidden = true; return; } void last;
  }
  let q = 0; function soon() { if (q) return; q = requestAnimationFrame(() => { q = 0; place(); }); }
  function start() { const v = document.getElementById('view'); if (v) new MutationObserver(soon).observe(v, { childList: true }); place(); setInterval(place, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* 큰 숫자 입력 칸의 천 단위 쉼표(2026-11-19 대표 지시 「쉼표는 서비스 내 숫자에 모두」) — data-comma 가 붙은 칸.
   화면에 보이는 글자만 꾸밉니다. 저장할 때는 숫자만 남겨 읽습니다. */
(function () {
  function fmt(el) {
    var d = String(el.value || '').replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, ''), v = d ? Number(d).toLocaleString('ko-KR') : '';
    if (el.value !== v) { el.value = v; try { el.setSelectionRange(v.length, v.length); } catch (e) {} }
  }
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.matches && t.matches('input[data-comma]')) fmt(t); }, true);
  document.addEventListener('focusin', function (e) { var t = e.target; if (t && t.matches && t.matches('input[data-comma]')) fmt(t); }, true);
  window.DS_COMMA = { fmt: fmt };
})();
