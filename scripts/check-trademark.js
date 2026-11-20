#!/usr/bin/env node
/* 상표 표시(®) 사용 금지 검사 — 상표 '출원 중'에는 ® 를 쓰면 안 됩니다.
   사이트에 공개되는 파일에 ® / &reg; / &#174; 가 있으면 실패합니다. (규칙: docs/TRADEMARK-RULES.md)
   상표 등록이 끝나고 대표님이 알려 주면, 이 검사를 새 규칙(DATASMITH® 표기 + 등록 링크)에 맞게 바꿉니다. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['node_modules', 'attic', '.git', 'datasmith-asset-src', 'sql', 'scripts', 'docs', 'netlify', '_site']);
const EXT = /\.(html|js|css|json|md|txt|svg|webmanifest|xml)$/i;
const RE = /®|&reg;|&#0*174;|&#x0*ae;|\\u00ae/i;
const SELF_OK = new Set(['CHANGELOG.md', 'OPERATING_RULES.md', 'README.md', 'SECURITY.md']);
let bad = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); continue; }
    if (!EXT.test(e.name) || SELF_OK.has(e.name)) continue;
    const t = fs.readFileSync(p, 'utf8');
    if (RE.test(t)) bad.push(path.relative(ROOT, p));
  }
})(ROOT);
if (bad.length) { console.error('✗ 상표 등록 전에는 ® 를 쓸 수 없습니다:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('✓ ® 사용 없음 (상표 출원 중 규칙 준수)');
