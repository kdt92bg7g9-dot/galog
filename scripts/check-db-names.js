#!/usr/bin/env node
// 화면 코드에 쓰인 DB 이름(livera_…)이 모두 scripts/db-renames.txt 에 있는지 점검 — 없으면 이름 변경 때 그 기능만 옛 이름을 찾아 오류가 납니다.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const root = path.join(__dirname, '..');
const names = new Set(fs.readFileSync(path.join(__dirname, 'db-renames.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean));
const files = cp.execSync('git ls-files -z', { cwd: root, maxBuffer: 1 << 26 }).toString().split('\0').filter(f =>
  /\.(js|html|ts|tsx|mjs)$/.test(f) && !/^(sql|docs|policies|scripts|intro-media|datasmith-asset|datasmith-asset-src\/(out|supabase))\//.test(f));
const bad = [];
for (const f of files) {
  let t; try { t = fs.readFileSync(path.join(root, f), 'utf8'); } catch (e) { continue; }
  for (const m of t.matchAll(/\blivera_[A-Za-z0-9_]+/g)) {
    if (m[0].endsWith('_')) continue;            // 접두사 표기(예: livera_my_)는 허용
    if (!names.has(m[0])) bad.push(f + ': ' + m[0]);
  }
}
if (bad.length) { console.error('✗ db-renames.txt 에 없는 DB 이름 ' + bad.length + '곳:\n' + [...new Set(bad)].join('\n')); process.exit(1); }
console.log('✓ 화면 코드의 DB 이름(livera_…)이 모두 이름 변경 목록에 있음 (' + files.length + '개 파일 검사)');
