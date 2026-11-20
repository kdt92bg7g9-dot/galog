#!/usr/bin/env node
/* 기록 신호 말투 점검(2026-11-21 대표 지시 「분석 결과는 최대한 보수적으로 — 단정 짓지 말고」)
   datasmith-signals.js 와 서비스별 신호 파일(…/signals.js)의 글에 단정 · 진단하는 말이 있으면 멈춥니다. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FILES = ['datasmith-signals.js'].concat(['pet/js/signals.js', 'baby/signals.js', 'ledger/signals.js'].filter(f => fs.existsSync(path.join(ROOT, f))));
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
