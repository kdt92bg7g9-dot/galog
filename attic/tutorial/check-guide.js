#!/usr/bin/env node
/* 사용법 안내(datasmith-guide.js)가 가리키는 단추가 지금 화면 코드에 아직 있는지 봅니다(역할 문서 52 · 56조).
   단추 이름 · data- 속성을 바꾸거나 지우면 여기서 걸립니다 — 그때 안내의 단계도 같은 판에서 고칩니다. */
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(R, 'datasmith-guide.js'), 'utf8');
const FILES = ['ledger/app.js', 'ledger/index.html', 'pet/index.html', 'datasmith-unify.js', 'global-nav.js', 'datasmith-qa.js', 'datasmith-fold.js']
  .concat(fs.readdirSync(path.join(R, 'pet/js')).filter(f => f.endsWith('.js')).map(f => 'pet/js/' + f));
const hay = FILES.map(f => fs.readFileSync(path.join(R, f), 'utf8')).join('\n');
const sels = [];
src.replace(/\b(?:s|alt): '([^']+)'/g, (m, s) => sels.push(s));
src.replace(/click\('([^']+)'\)/g, (m, s) => sels.push(s));
const bad = [];
sels.forEach(sel => sel.split(',').forEach(one => {
  const toks = [];
  one.replace(/\[data-([a-z0-9-]+)(?:=["']?([^\]"']+)["']?)?\]/g, (m, k, v) => toks.push(v ? ['data-' + k, v] : ['data-' + k]));
  one.replace(/#([A-Za-z][\w-]*)/g, (m, id) => toks.push(['id', id]));
  one.replace(/(?:^|\s|\])\.([a-z][\w-]*)/g, (m, c) => toks.push(['class', c]));
  toks.forEach(t => {
    let ok;
    if (t[0] === 'id') ok = new RegExp('id=\\\\?["\']' + t[1] + '\\\\?["\']|id = [\'"]' + t[1] + '[\'"]|\\.id = \'' + t[1] + '\'').test(hay) || hay.includes("'" + t[1] + "'") || hay.includes('"' + t[1] + '"');
    else if (t[0] === 'class') ok = new RegExp('\\b' + t[1] + '\\b').test(hay);
    else ok = hay.includes(t[0]) && (!t[1] || hay.includes(t[1]));
    if (!ok) bad.push(sel + '  →  ' + t.join('='));
  });
}));
if (bad.length) { console.error('사용법 안내가 가리키는 단추를 화면 코드에서 찾지 못했습니다:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('사용법 안내 점검 통과 · 단추 ' + sels.length + '곳');
