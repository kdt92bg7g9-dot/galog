#!/usr/bin/env node
/* 기록 신호 말투 점검(2026-11-21 대표 지시 「분석 결과는 최대한 보수적으로 — 단정 짓지 말고」)
   datasmith-signals.js 와 서비스별 신호 파일(…/signals.js)의 글에 단정 · 진단하는 말이 있으면 멈춥니다. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FILES = ['datasmith-signals.js', 'datasmith-cross.js', 'datasmith-conditions.js', 'datasmith-refs.js'].concat(['pet/js/signals.js', 'baby/signals.js', 'ledger/signals.js'].filter(f => fs.existsSync(path.join(ROOT, f))));
const BAN = [
  [/때문입니다|때문에\s*(생겼|나타났|그렇)/, '원인 단정(때문)'],
  [/원인입니다|원인이\s*됩니다|원인으로\s*보입니다/, '원인 단정'],
  [/확실|틀림없|분명히|반드시|무조건|100\s*%|보장/, '단정 · 과장'],
  [/(질병|질환|병)입니다|진단합니다|진단됩니다|의심됩니다/, '진단'],
  [/(먹이|복용하|투약하)(세요|시길 바랍니다|십시오)|용량을\s*(늘|줄)/, '약 · 양 권유'],
  [/!|하세요|하십시오/, '말투(느낌표 · 해요체 · 십시오)']
];
let bad = 0;
FILES.forEach(f => {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const strs = src.match(/'(?:[^'\\\n]|\\.)*'/g) || [];
  strs.filter(x => /[가-힣]/.test(x)).forEach(x => BAN.forEach(([re, why]) => { if (re.test(x)) { bad++; console.log(`  ✗ ${f}: ${why} — ${x.slice(0, 80)}`); } }));
});
if (bad) { console.log(`[signals] 단정 · 진단으로 읽힐 수 있는 말 ${bad}곳 — 「함께 나타났습니다 · 이어졌습니다 · 살펴보시길 권합니다」로 고치시길 바랍니다`); process.exit(1); }
console.log(`[signals] 파일 ${FILES.length}개 · 말투 문제 0개`);

/* 빠진 기록 칸 점검(2026-11-21 대표 지시 「기능이 추가되더라도 분석 기능에 자동으로 추가해서 결과에 반영할 수 있게 항상 기억해줘」)
   · 육아: baby/app.js TYPES 의 모든 종류가 baby/signals.js COVER 에 있어야 합니다.
   · 장부: ledger/app.js 에서 type: 'entry' 로 만드는 기록 줄의 모든 칸이 ledger/signals.js FIELDS 에 있어야 합니다.
   · 반려동물: pet/js/insight.js FIELDS(scripts/check-insight-coverage.js 가 점검). */
(function () {
  let miss = 0;
  const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  function objKeys(src, re) {   /* 객체 글자 가운데 re 를 품은 것의 맨 바깥 칸 이름들 */
    const keys = new Set(); let m; re.lastIndex = 0;
    while ((m = re.exec(src))) {
      let i = m.index, d = 0; for (; i >= 0; i--) { const c = src[i]; if (c === '}') d++; else if (c === '{') { if (d === 0) break; d--; } }
      let j = i + 1; d = 0; let tok = '', prev = '{';
      for (; j < src.length; j++) {
        const c = src[j];
        if (c === "'" || c === '"') { const q = c; j++; while (j < src.length && src[j] !== q) { if (src[j] === '\\') j++; j++; } prev = 'x'; continue; }
        if (c === '{' || c === '(' || c === '[') { d++; prev = c; continue; }
        if (c === '}' || c === ')' || c === ']') { if (d === 0) break; d--; prev = c; continue; }
        if (d === 0) { const k = /^\s*([A-Za-z_$][\w$]*)\s*:/.exec(src.slice(j)); if (k && (prev === '{' || prev === ',')) { keys.add(k[1]); j += k[0].length - 1; prev = ':'; continue; } }
        if (!/\s/.test(c)) prev = c;
      }
    }
    return keys;
  }
  const bapp = rd('baby/app.js'), tm = /var TYPES = \{([\s\S]*?)\};/.exec(bapp);
  const types = tm ? (tm[1].match(/(\w+):\s*\[/g) || []).map(x => x.replace(/:.*$/, '').trim()) : [];
  const cov = /var COVER = \{([\s\S]*?)\};/.exec(rd('baby/signals.js'));
  const ck = cov ? (cov[1].match(/(\w+):\s*'/g) || []).map(x => x.replace(/:.*$/, '').trim()) : [];
  types.forEach(t => { if (ck.indexOf(t) < 0) { miss++; console.log(`  ✗ 육아 기록 종류 「${t}」가 baby/signals.js COVER 에 없습니다 — 분석에 넣거나 '-:이유'를 적으시길 바랍니다`); } });
  const lk = objKeys(rd('ledger/app.js'), /type:\s*'entry'/g);
  const lf = /var FIELDS = \{([\s\S]*?)\};/.exec(rd('ledger/signals.js'));
  const fk = lf ? (lf[1].match(/(\w+):\s*'/g) || []).map(x => x.replace(/:.*$/, '').trim()) : [];
  [...lk].forEach(k => { if (fk.indexOf(k) < 0) { miss++; console.log(`  ✗ 장부 기록 칸 「${k}」가 ledger/signals.js FIELDS 에 없습니다 — 분석에 넣거나 '-:이유'를 적으시길 바랍니다`); } });
  /* 서비스 넘나들기(datasmith-cross.js): 서비스가 남기는 하루 요약 칸은 KEYS 에 뜻이 적혀 있어야 합니다 */
  const cross = rd('datasmith-cross.js'), km = /var KEYS = \{([\s\S]*?)\n  \};/.exec(cross);
  [['ledger', 'ledger/signals.js'], ['pet', 'pet/js/signals.js'], ['baby', 'baby/signals.js']].forEach(([svc, f]) => {
    const src = rd(f), a = src.indexOf('if (window.DS_CROSS)'), b = src.indexOf("DS_CROSS.put('" + svc + "'");
    if (a < 0 || b < 0) { miss++; console.log(`  ✗ ${f}: 서비스 넘나들기 하루 요약(DS_CROSS.put)이 없습니다`); return; }
    const line = km && new RegExp('\\b' + svc + ':\\s*\\{([^}]*)\\}').exec(km[1]), ks = line ? (line[1].match(/(\w+):\s*'/g) || []).map(x => x.replace(/:.*$/, '').trim()) : [];
    const used = new Set((src.slice(a, b).match(/\bx\.(\w+)\s*(=|\+=)/g) || []).map(x => x.replace(/^x\./, '').replace(/\s*\+?=$/, '')));
    [...used].forEach(k => { if (ks.indexOf(k) < 0) { miss++; console.log(`  ✗ ${f}: 하루 요약 칸 「${k}」가 datasmith-cross.js KEYS.${svc} 에 없습니다`); } });
  });
  if (miss) { console.log(`[signals] 분석에서 빠진 기록 칸 ${miss}개`); process.exit(1); }
  console.log(`[signals] 육아 기록 종류 ${types.length}개 · 장부 기록 칸 ${lk.size}개 모두 분석 목록에 있음`);
})();
