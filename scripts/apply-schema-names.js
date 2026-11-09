#!/usr/bin/env node
/* 내부 저장 이름(스키마) 전환 스위치 — 빌드된 사이트 폴더(_site)에서만 글자를 바꿉니다. 저장소 원본 파일은 건드리지 않습니다.
   사용: node scripts/apply-schema-names.js <사이트폴더> <staging|production>
   읽는 파일: scripts/schema-names.<환경>  (내용이 new 이면 새 이름, 그 외(old)면 아무것도 안 함)
   바꾸는 것:  livfolio -> datasmith_asset · moapet -> datasmith_pet · resume_archive -> datasmith_cv
              (supabase 클라이언트의 db.schema 설정과 Accept-Profile / Content-Profile 머리글만. 서비스 구분값·저장소 키 문자열은 그대로)
   안전장치: new 로 바꾼 뒤에도 옛 설정이 한 곳이라도 남아 있으면 실패 → 배포가 멈춥니다. */
const fs = require('fs'), path = require('path');
const [DIR, ENV] = process.argv.slice(2);
if (!DIR || !['staging', 'production'].includes(ENV)) { console.error('사용법: node scripts/apply-schema-names.js <폴더> <staging|production>'); process.exit(1); }
const flag = (fs.readFileSync(path.join(__dirname, 'schema-names.' + ENV), 'utf8').trim().split(/\s+/)[0] || 'old').toLowerCase();
if (flag !== 'new') { console.log('스키마 이름: 옛 이름 유지 (' + ENV + ')'); process.exit(0); }
const MAP = { livfolio: 'datasmith_asset', moapet: 'datasmith_pet', resume_archive: 'datasmith_cv' };
const NAMES = '(livfolio|moapet|resume_archive)';
const RULES = [
  new RegExp('(\\bschema\\s*:\\s*)(["\'`])' + NAMES + '\\2', 'g'),                 // createClient(..., { db: { schema: "x" } })
  new RegExp('(\\.schema\\(\\s*)(["\'`])' + NAMES + '\\2', 'g'),                    // sb.schema('x')
  new RegExp('((?:Accept|Content)-Profile["\']?\\s*[:,]\\s*)(["\'`])' + NAMES + '\\2', 'g'),
  new RegExp('((?:Accept|Content)-Profile["\']?\\s*[:,]\\s*)(["\'`])' + NAMES + '\\2', 'g'),
];
const LEFT = new RegExp('(\\bschema\\s*:\\s*|\\.schema\\(\\s*|(?:Accept|Content)-Profile["\']?\\s*[:,]\\s*)["\'`]' + NAMES + '["\'`]');
const TEXT = /\.(html|js|mjs)$/;
let files = 0, subs = 0, left = [];
(function walk(d) {
  for (const n of fs.readdirSync(d)) {
    const p = path.join(d, n), st = fs.statSync(p);
    if (st.isDirectory()) { walk(p); continue; }
    if (!TEXT.test(n) || st.size > 20 * 1024 * 1024) continue;
    let s = fs.readFileSync(p, 'utf8'), o = s;
    for (const r of RULES) s = s.replace(r, (m, a, q, k) => { subs++; return a + q + MAP[k] + q; });
    if (s !== o) { fs.writeFileSync(p, s); files++; }
    if (LEFT.test(s)) left.push(p);
  }
})(DIR);
if (left.length) { console.error('✗ 옛 스키마 이름이 남은 파일 ' + left.length + '개: ' + left.slice(0, 5).join(', ')); process.exit(1); }
console.log('스키마 새 이름 적용(' + ENV + '): 파일 ' + files + '개, 치환 ' + subs + '곳');
