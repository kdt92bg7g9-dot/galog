#!/usr/bin/env node
/* DATASMITH 영어판 — 번역 작업용 묶음 꺼내기·넣기
 *
 *   node scripts/i18n/batch.js out <파일…> > /tmp/b.json   아직 번역 안 된 조각을 번호와 함께 꺼냄
 *   node scripts/i18n/batch.js in /tmp/b.json /tmp/b.en.json  번역문을 점검한 뒤 번역표에 넣음
 *
 * 넣기 점검(하나라도 어긋나면 그 칸은 넣지 않고 알려 줌)
 *  - 번역문에 한글이 남음
 *  - ${…} 식이 원문과 다름(코드가 바뀌면 화면이 깨지므로 식은 그대로, 순서만 바꿀 수 있음)
 *  - HTML 태그 수가 원문과 다름
 *  - %s·{n} 같은 자리표시가 원문과 다름
 */
'use strict';
const fs = require('fs'), path = require('path');
const { segmentsFor, hasKo } = require('./segments');
const files = require('./files');
const ROOT = path.resolve(__dirname, '../..');
const DIR = path.join(ROOT, 'i18n/en');
const [cmd, ...args] = process.argv.slice(2);
const dicts = files.loadDicts(DIR);
{ const _ks = files.allKeys(dicts); require('./segments').setWholeCheck(r => _ks.has(r)); }
delete dicts._replace;

function have(rel, raw) {
  const d = dicts[files.groupOf(rel)] || {};
  const sc = '@' + files.scopeOf(rel);
  return (d[sc] && typeof d[sc][raw] === 'string') || d[raw] || (dicts.common && dicts.common[raw] && dicts.common[raw] !== '=' ? dicts.common[raw] : '');
}

if (cmd === 'out') {
  const items = [], seen = new Set();
  const all = files.listSiteFiles(ROOT);
  const want = args.length ? all.filter(f => args.some(a => f === a || f.startsWith(a.replace(/\/?$/, '/')) || (a.endsWith('*') && f.startsWith(a.slice(0, -1))))) : all;
  for (const rel of want) {
    if (files.CODE_ONLY.has(rel)) continue;
    const src = files.enMain(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    for (const s of segmentsFor(rel, src)) {
      if (s.kind === 'comment' || s.kind === 'js-re' || s.kind === 'js-key' || s.kind === 'js-id' || s.cmp || s.key || have(rel, s.raw)) continue;
      const k = files.groupOf(rel) + '\u0000' + s.raw;
      if (seen.has(k)) continue; seen.add(k);
      items.push({ id: items.length + 1, f: rel, k: s.kind, ko: s.raw });
    }
  }
  process.stdout.write(JSON.stringify(items, null, 1));
  process.stderr.write(items.length + ' items, ' + items.reduce((a, b) => a + b.ko.length, 0) + ' chars\n');
} else if (cmd === 'in') {
  const items = JSON.parse(fs.readFileSync(args[0], 'utf8'));
  const tr = JSON.parse(fs.readFileSync(args[1], 'utf8'));
  const byId = new Map(items.map(i => [String(i.id), i]));
  const exprs = s => (s.match(/\$\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g) || []).sort().join('\u0001');
  const tags = s => (s.match(/<\/?[a-zA-Z][\w-]*/g) || []).map(t => t.toLowerCase()).sort().join(',');
  const holes = s => (s.match(/%[sd]|\{\d+\}|\{[a-z_]+\}/gi) || []).sort().join(',');
  let ok = 0; const bad = [];
  for (const [id, en0] of Object.entries(tr)) {
    const it = byId.get(String(id));
    if (!it) { bad.push(id + ': 없는 번호'); continue; }
    const fileScope = en0 && typeof en0 === 'object';
    const en = String(fileScope ? en0.f : en0);
    const why = [];
    if (en === '=') { /* 그대로 두기(코드가 쓰는 값) — 배포 때 \\u 로 바꿔 한글이 보이지 않게 */ }
    else if (hasKo(en)) why.push('한글 남음');
    if (en !== '=') {
      if (it.k === 'js-tpl' && exprs(it.ko) !== exprs(en)) why.push('${…} 식이 다름');
      if (tags(it.ko) !== tags(en)) why.push('태그 다름');
      if (holes(it.ko) !== holes(en)) why.push('자리표시 다름');
    }
    if (!en.trim() && it.ko.trim() && !fileScope) why.push('빈 번역');
    if (why.length) { bad.push(id + ' [' + it.f + '] ' + why.join('·') + ' :: ' + it.ko.slice(0, 70).replace(/\n/g, ' ')); continue; }
    const g = files.groupOf(it.f);
    const d = dicts[g] || (dicts[g] = {});
    if (fileScope) { const sc = '@' + files.scopeOf(it.f); (d[sc] = d[sc] || {})[it.ko] = en; }
    else d[it.ko] = en;
    ok++;
  }
  for (const [g, d] of Object.entries(dicts)) fs.writeFileSync(path.join(DIR, g + '.json'), JSON.stringify(d, null, 1) + '\n');
  console.log('넣음 ' + ok + ' · 못 넣음 ' + bad.length + ' · 번역 안 한 번호 ' + (items.length - Object.keys(tr).length));
  bad.forEach(b => console.log('  ' + b));
  const left = items.filter(i => !(String(i.id) in tr)).map(i => i.id);
  if (left.length) console.log('  빠진 번호: ' + left.slice(0, 60).join(','));
} else {
  console.log('사용법: batch.js out <파일…> | batch.js in <꺼낸.json> <번역.json>');
}
