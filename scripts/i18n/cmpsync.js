#!/usr/bin/env node
/* 비교 자리 맞추기: 화면에 번역된 값(예: 사료 종류 「간식」→「Treat」)을 코드가 === 로 비교하는 곳도
   같은 영어로 바꿔야 영어판에서 저장·비교가 맞음. 묶음(폴더)의 비교 자리 원문 중 같은 묶음에서
   번역된 것만 '@cmp' 에 넣음.  node scripts/i18n/cmpsync.js pet  */
const fs = require('fs'), path = require('path');
const files = require('./files');
const { segmentsFor, setWholeCheck } = require('./segments');
const ROOT = path.join(__dirname, '..', '..'), DIR = path.join(ROOT, 'i18n/en');
const g = process.argv[2]; if (!g) { console.log('사용법: cmpsync.js <묶음>'); process.exit(1); }
const dicts = files.loadDicts(DIR); delete dicts._replace;
{ const ks = files.allKeys(dicts); setWholeCheck(r => ks.has(r)); }
const d = dicts[g] = dicts[g] || {};
const look = (rel, raw) => { const ov = d['@' + files.scopeOf(rel)]; if (ov && typeof ov[raw] === 'string' && ov[raw] !== '=') return ov[raw]; if (typeof d[raw] === 'string' && d[raw] && d[raw] !== '=') return d[raw]; return null; };
const rels = files.listSiteFiles(ROOT).filter(r => files.groupOf(r) === g && /\.(js|html)$/.test(r));
const cmp = new Set(), shown = {};
for (const rel of rels) {
  const src = files.enMain(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  let segs; try { segs = segmentsFor(rel, src); } catch (e) { continue; }
  for (const s of segs) {
    if (s.cmp) cmp.add(s.raw);
    else if (s.kind === 'js-str' || s.kind === 'html-text' || s.kind === 'html-attr' || s.kind === 'js-q') { const t = look(rel, s.raw); if (t) (shown[s.raw] = shown[s.raw] || new Set()).add(t); }
  }
}
const out = d['@cmp'] = d['@cmp'] || {}; let n = 0; const amb = [];
for (const raw of cmp) {
  if (out[raw]) continue;
  const ts = shown[raw]; if (!ts) continue;
  if (ts.size > 1) { amb.push(raw + ' → ' + [...ts].join(' | ')); continue; }
  out[raw] = [...ts][0]; n++;
}
fs.writeFileSync(path.join(DIR, g + '.json'), JSON.stringify(d, null, 1) + '\n');
console.log('@cmp 추가 ' + n + ' · 비교 자리 ' + cmp.size + ' · 뜻이 여러 개라 건너뜀 ' + amb.length);
amb.slice(0, 40).forEach(a => console.log('  ' + a));
