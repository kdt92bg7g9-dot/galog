#!/usr/bin/env node
// 빌드된 사이트(_site)에서 DB 안의 옛 이름(livera_…)을 새 이름(datasmith_…)으로 바꿉니다 — SQL 1074 와 같은 시점에 맞추기 위한 환경별 스위치.
// 사용: node scripts/apply-db-names.js <폴더> <staging|production>
// scripts/db-names.<환경> 이 `new` 일 때만 치환(없거나 old 면 그대로). 치환 대상은 scripts/db-renames.txt 에 있는 이름뿐입니다.
const fs = require('fs'), path = require('path');
const dir = process.argv[2], env = process.argv[3];
if (!dir || !env) { console.error('사용: node scripts/apply-db-names.js <폴더> <staging|production>'); process.exit(2); }
let mode = 'old';
try { mode = fs.readFileSync(path.join(__dirname, 'db-names.' + env), 'utf8').trim(); } catch (e) {}
if (mode !== 'new') { console.log('[db-names] ' + env + ': old — 변경 없음'); process.exit(0); }
const names = new Set(fs.readFileSync(path.join(__dirname, 'db-renames.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean));
let files = 0, subs = 0;
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { if (f.name === 'node_modules' || f.name === '.git' || f.name === 'sql') continue; walk(p); continue; }
    if (!/\.(js|html|mjs)$/.test(f.name)) continue;
    const t = fs.readFileSync(p, 'utf8');
    if (t.indexOf('livera_') < 0) continue;
    let n = 0;
    const o = t.replace(/\blivera_[A-Za-z0-9_]+/g, m => names.has(m) ? (n++, m.replace('livera_', 'datasmith_')) : m);
    if (n) { fs.writeFileSync(p, o); files++; subs += n; }
  }
})(dir);
console.log('[db-names] ' + env + ': new — ' + files + '개 파일, ' + subs + '곳 치환');
