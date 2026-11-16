/**/
/* ---------------- ingredient analyzer ---------------- */
const FORM_RULES = [
  { re: /\uac00\uc218\ubd84\ud574|hydrolyz/i, f: 0.55, note: '가수분해 처리 — 위험도는 낮아지지만 0은 아닙니다' },
  { re: /(\uc720|\uc624\uc77c|oil)$/i, f: 0.72, note: '정제된 기름 — 단백질이 거의 남지 않아 위험도가 낮아집니다' },
  { re: /\ud5a5|flavor/i, f: 0.5, note: '향료 — 원료 단백질이 조금 남아 있을 수 있습니다' },
  { re: /\ubd84\ub9d0|\uac74\uc870|\ud30c\uc6b0\ub354|powder/i, f: 0.95, note: '건조 분말 — 단백질이 진합니다' },
  { re: /\ubd80\uc0b0\ubb3c|by-?product/i, f: 1.05, note: '부산물 — 어떤 부위인지 알기 어렵습니다' }
];

function norm(s) {
  return String(s).toLowerCase()
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s+/g, '')
    .replace(/[^0-9a-z\uac00-\ud7a3\-]/g, '');
}

function tokenize(text) {
  const out = [];
  /**/
  const segs = []; let depth = 0, cur = '';
  for (const ch of String(text)) {
    if (ch === '(' || ch === '（') depth++;
    else if ((ch === ')' || ch === '）') && depth > 0) depth--;
    if (depth === 0 && /[,，、\n;·•]/.test(ch)) { segs.push(cur); cur = ''; } else cur += ch;
  }
  segs.push(cur);
  segs.forEach(seg => {
    const s = seg.trim();
    if (!s) return;
    const m = s.match(/^([^(（]*)[(（](.*)[)）]\s*$/);
    if (m && m[1].trim()) {
      out.push({ raw: m[1].trim() });
      m[2].split(/[,，、\/]/).forEach(x => { if (x.trim()) out.push({ raw: x.trim() }); });
    } else {
      out.push({ raw: s });
    }
  });
  return out;
}

/**/
const KEY_NOT = {
  '버터': /(\ub545\ucf69|\uc544\ubaac\ub4dc|\uc2dc\uc5b4|\ucf54\ucf54\uc544|\uce74\uce74\uc624|\uacac\uacfc|\ud53c\ub11b|peanut|almond|shea|cocoa)\ubc84\ud130/,
  '오리': /\uc624\ub9ac\uc5d4|\uc624\ub9ac\uc9c0|\uc624\ub9ac\uc9c4|\uc624\ub9ac\uac74|\uc624\ub9ac\uc628/,
  '돼지': /\ub3fc\uc9c0\uac10\uc790/,
  '치즈': /\uce58\uc988\ubc84\uac70/
};

function bestMatch(t, keys) {
  let best = null;
  for (const key of keys) {
    const k = norm(key);
    if (!k) continue;
    if (KEY_NOT[k] && KEY_NOT[k].test(t)) continue;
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
      formNote, formF, hydro: /\uac00\uc218\ubd84\ud574|hydrolyz/i.test(tk.raw), strength: found.strength, crossF: found.crossF, sens: Math.round(sens * 100)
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
  if (pct >= 70) return { key: 'avoid', label: '회피 권장', short: '회피', color: 'var(--signal)', bg: 'var(--signal-soft)', desc: '등록한 알러지 성분이 들어 있습니다. 먹이지 마시길 바랍니다.' };
  if (pct >= 40) return { key: 'warn', label: '주의 필요', short: '주의', color: '#C2600F', bg: 'var(--amber-soft)', desc: '알러지를 일으킬 수 있습니다. 조금씩 먹여 보는 것도 피하는 게 좋습니다.' };
  if (pct >= 15) return { key: 'watch', label: '관찰 필요', short: '관찰', color: '#8A6A1E', bg: 'var(--amber-soft)', desc: '같은 성분은 아니지만 비슷한 반응이 나올 수 있습니다. 먹인 뒤 48시간 지켜봐 주시길 바랍니다.' };
  return { key: 'low', label: '낮음', short: '낮음', color: 'var(--ok)', bg: 'var(--ok-soft)', desc: '등록한 알러지와 겹치는 성분이 없습니다.' };
}

