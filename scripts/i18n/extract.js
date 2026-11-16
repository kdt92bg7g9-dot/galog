#!/usr/bin/env node
/* DATASMITH 영어판 — 번역표(i18n/en/*.json)에 아직 없는 한글 조각을 빈 칸으로 추가합니다.
 *
 *   node scripts/i18n/extract.js            번역표 갱신 + 남은 칸 수 보고
 *   node scripts/i18n/extract.js --report   번역표는 그대로, 남은 칸 수만
 *
 * 번역표: 그룹(서비스·폴더)마다 한 파일. { "한글 원문 조각": "English" }
 * 같은 원문이라도 파일마다 다르게 옮겨야 하면 "@파일경로" 칸 안에 따로 적습니다.
 *   { "@cv/index.html": { "확인": "Got it" } }
 * 빈 칸("")은 아직 번역 안 된 것 — 배포 때 /en 에 한글이 남아 배포가 멈춥니다.
 */
'use strict';
const fs = require('fs'), path = require('path');
const { segmentsFor } = require('./segments');
const files = require('./files');

const ROOT = path.resolve(__dirname, '../..');
const DIR = path.join(ROOT, 'i18n/en');
const REPORT = process.argv.includes('--report');

const dicts = files.loadDicts(DIR);
{ const _ks = files.allKeys(dicts); require('./segments').setWholeCheck(r => _ks.has(r)); }
delete dicts._replace;
const seenByGroup = {};
let total = 0, missing = 0, errors = [];
const missByFile = {};

for (const rel of files.listSiteFiles(ROOT)) {
  if (files.CODE_ONLY.has(rel)) continue;
  const src = files.enMain(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  let segs;
  try { segs = segmentsFor(rel, src); } catch (e) { errors.push(rel + ': ' + e.message); continue; }
  const g = files.groupOf(rel);
  const d = dicts[g] || (dicts[g] = {});
  const seen = seenByGroup[g] || (seenByGroup[g] = new Set());
  for (const s of segs) {
    if (s.kind === 'comment' || s.kind === 'js-re' || s.kind === 'js-key' || s.kind === 'js-id' || s.cmp || s.key) continue;
    total++;
    seen.add(s.raw);
    const ov = d['@' + files.scopeOf(rel)];
    const have = (ov && typeof ov[s.raw] === 'string') || d[s.raw];
    if (!have) {
      missing++;
      missByFile[rel] = (missByFile[rel] || 0) + 1;
      if (!(s.raw in d)) d[s.raw] = '';
    }
  }
}

if (!REPORT) {
  fs.mkdirSync(DIR, { recursive: true });
  for (const [g, d] of Object.entries(dicts)) {
    // 더 이상 화면에 없는 빈 칸은 정리(번역된 칸은 남겨 둠 — 다시 쓰일 수 있음)
    const seen = seenByGroup[g] || new Set();
    for (const k of Object.keys(d)) if (!k.startsWith('@') && d[k] === '' && !seen.has(k)) delete d[k];
    if (!Object.keys(d).length) continue;
    fs.writeFileSync(path.join(DIR, g + '.json'), JSON.stringify(d, null, 1) + '\n');
  }
}
const top = Object.entries(missByFile).sort((a, b) => b[1] - a[1]);
console.log(`조각 ${total}개 중 번역 안 된 것 ${missing}개`);
for (const [f, n] of top.slice(0, process.argv.includes('--all') ? 1e9 : 25)) console.log(String(n).padStart(6), f);
if (errors.length) { console.log('\n읽지 못한 파일:'); errors.forEach(e => console.log('  ' + e)); process.exitCode = 1; }
