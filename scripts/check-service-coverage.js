#!/usr/bin/env node
/* 서비스 목록(global-nav.js 의 DS_SERVICES)에 있는 모든 서비스가 「서비스 전체를 나열하는 화면·문서」에 빠짐없이 들어 있는지 점검합니다.
   새 서비스를 추가했는데 로그인창·소개·정책 등에 빠졌으면 실패(종료 코드 1). 실행: node scripts/check-service-coverage.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const nav = fs.readFileSync(path.join(root, 'global-nav.js'), 'utf8');
const svcs = [...nav.matchAll(/key:\s*'([a-z0-9]+)',\s*svc:[^\n]*?name:\s*'(?:DATASMITH )?([^']+)'/g)].map(m => ({ key: m[1], name: m[2] }));
/* 서비스 전체를 나열해야 하는 파일 (새 파일이 생기면 여기에 추가) */
/* 2026-11-19 대표 지시: 서비스 소개(welcome.html) · BI 소개(brand.html)는 내용을 지웠습니다(다시 만들 예정) — 다시 만들면 이 목록에 되돌립니다 */
const FILES = [/* login.html 은 2026-11-19 장부 · 돌봄 둘만 소개(묶은 서비스 · 종료 예정은 뺌) */ 'consulting.html', 'brand/services.json', 'policies/privacy.html', 'policies/terms.html', 'account.html', 'service-tour.js', 'membership-ui.js', 'datasmith-os.js', 'datasmith-brand.css', /* _headers 는 2026-11-20 옛 화면을 닫으며 뺌(파일 캐시 목록일 뿐 · 배포에도 안 올라감) */ 'datasmith-feedback.js', 'datasmith-saveguard.js', 'datasmith-menuicons.js', 'admin-members.html'];
let bad = 0;
for (const s of svcs) {
  const toks = [s.key, 'datasmith-' + s.key, s.name, s.name.replace('&', '&amp;')].map(x => x.toLowerCase());
  for (const f of FILES) {
    const p = path.join(root, f); if (!fs.existsSync(p)) { console.log('✗ 점검 대상 파일 없음: ' + f); bad++; continue; }
    const t = fs.readFileSync(p, 'utf8').toLowerCase();
    if (!toks.some(x => t.includes(x))) { console.log('✗ ' + f + ' 에 「' + s.name + '」 없음'); bad++; }
  }
}
console.log(bad ? '실패 ' + bad + '건' : '이상 없음 — 서비스 ' + svcs.length + '개 × 파일 ' + FILES.length + '개');
process.exit(bad ? 1 : 0);
