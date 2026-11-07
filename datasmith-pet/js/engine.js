/* DATASMITH Pet · 성분 알러지 분석 엔진 (순수 로직) */
/* ---------------- ingredient analyzer ---------------- */
const FORM_RULES = [
  { re: /가수분해|hydrolyz/i, f: 0.55, note: '가수분해 처리 — 저분자화로 위험도는 낮아지나 0이 아닙니다' },
  { re: /(유|오일|oil)$/i, f: 0.72, note: '정제 유지 형태 — 단백질 잔류량이 적어 위험도 완화' },
  { re: /향|flavor/i, f: 0.5, note: '착향료 형태 — 원료 유래 단백질이 소량 잔류' },
  { re: /분말|건조|파우더|powder/i, f: 0.95, note: '건조 분말 — 단백질 농축' },
  { re: /부산물|by-?product/i, f: 1.05, note: '부산물 — 원료 부위 불명확' }
];

function norm(s) {
  return String(s).toLowerCase()
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s+/g, '')
    .replace(/[^0-9a-z가-힣\-]/g, '');
}

function tokenize(text) {
  const out = [];
  String(text).split(/[,，、\n;·•]/).forEach(seg => {
    const s = seg.trim();
    if (!s) return;
    const m = s.match(/^([^(（]*)[(（]([^)）]*)[)）]\s*$/);
    if (m && m[1].trim()) {
      out.push({ raw: m[1].trim() });
      m[2].split(/[,，、\/]/).forEach(x => { if (x.trim()) out.push({ raw: x.trim() }); });
    } else {
      out.push({ raw: s });
    }
  });
  return out;
}

function bestMatch(t, keys) {
  let best = null;
  for (const key of keys) {
    const k = norm(key);
    if (!k) continue;
    if (t === k) { if (!best || k.length > best.len) best = { len: k.length, strength: 1 }; continue; }
    if (k.length >= 2 && t.includes(k)) {
      if (!best || k.length > best.len) best = { len: k.length, strength: 0.9 };
    }
  }
  return best;
}

function analyzeIngredients(text) {
  const tokens = tokenize(text);
  const n = tokens.length || 1;
  const owned = petAllergens().map(m => ({ name: m, key: MEMBER_KEY[m] || null })).filter(x => x.key);
  const customNames = petAllergens().filter(m => !MEMBER_KEY[m]);

  const hits = [];
  const tokenInfo = tokens.map((tk, i) => {
    const t = norm(tk.raw);
    let found = null;

    for (const own of owned) {
      const a = ALLERGENS[own.key];
      if (!a) continue;
      const m = bestMatch(t, a.keys);
      if (m) { found = { key: own.key, name: own.name, a, ...m, kind: 'direct', crossF: 1 }; break; }
    }
    if (!found) {
      for (const own of owned) {
        const cross = CROSS[own.key];
        if (!cross) continue;
        for (const ck in cross) {
          const a = ALLERGENS[ck];
          if (!a) continue;
          const m = bestMatch(t, a.keys);
          if (m) { found = { key: ck, name: own.name, a, ...m, kind: 'cross', crossF: cross[ck] }; break; }
        }
        if (found) break;
      }
    }
    if (!found && customNames.length) {
      for (const cn of customNames) {
        const c = norm(cn);
        if (c && t.includes(c) && t.length >= c.length) {
          found = { key: 'custom', name: cn, a: { label: cn, group: '직접 등록', risk: 80, keys: [] }, len: c.length, strength: 0.9, kind: 'direct', crossF: 1 };
          break;
        }
      }
    }
    if (!found) return { ...tk, hit: null };

    let formF = 1, formNote = '';
    for (const r of FORM_RULES) { if (r.re.test(tk.raw)) { formF = r.f; formNote = r.note; break; } }
    const pos = 1 - 0.45 * (i / Math.max(1, n - 1));
    const sens = (typeof allergyWeight === 'function') ? allergyWeight(found.name) : 1;
    const p = clamp(found.a.risk / 100 * found.strength * pos * formF * found.crossF * sens, 0.005, 0.98);
    const hit = {
      num: hits.length + 1, key: found.key, raw: tk.raw, label: found.a.label === found.name ? found.a.label : found.a.label,
      petLabel: found.name, pct: Math.round(p * 100), kind: found.kind,
      formNote, formF, hydro: /가수분해|hydrolyz/i.test(tk.raw), strength: found.strength, crossF: found.crossF, sens: Math.round(sens * 100)
    };
    hits.push(hit);
    return { ...tk, hit };
  });

  const sorted = hits.slice().sort((a, b) => b.pct - a.pct);
  const groups = {};
  hits.forEach(h => { const k = h.key || h.label; groups[k] = Math.max(groups[k] || 0, h.pct); });
  const vals = Object.values(groups).sort((a, b) => b - a);
  let overall = 0;
  if (vals.length) {
    overall = vals[0] / 100 + vals.slice(1).reduce((s, x) => s + x / 100, 0) * 0.22;
  }
  const pct = Math.round(clamp(overall, 0, 0.97) * 100);
  const lv = levelOf(pct);
  return { tokens: tokenInfo, hits, pct, lv, total: tokens.length, unknown: tokens.length - hits.length };
}

function levelOf(pct) {
  if (pct >= 70) return { key: 'avoid', label: '회피 권장', short: '회피', color: 'var(--signal)', bg: 'var(--signal-soft)', desc: '등록된 알러지 성분이 확인되었습니다. 급여하지 마세요.' };
  if (pct >= 40) return { key: 'warn', label: '주의 필요', short: '주의', color: '#C2600F', bg: 'var(--amber-soft)', desc: '알러지 유발 가능성이 있습니다. 소량 테스트도 피하는 편이 안전합니다.' };
  if (pct >= 15) return { key: 'watch', label: '관찰 필요', short: '관찰', color: '#8A6A1E', bg: 'var(--amber-soft)', desc: '직접 성분은 아니지만 교차 반응 가능성이 있습니다. 급여 후 48시간 관찰해 주세요.' };
  return { key: 'low', label: '낮음', short: '낮음', color: 'var(--ok)', bg: 'var(--ok-soft)', desc: '등록된 알러지와 일치하는 성분을 찾지 못했습니다.' };
}

