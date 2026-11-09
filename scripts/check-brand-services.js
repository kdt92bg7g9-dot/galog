/* BI/CI 소개 페이지의 「Smith의 작품들」 목록(brand/services.json)이 서비스 목록(global-nav.js 의 DS_SERVICES)과 맞는지 확인합니다.
   새 서비스를 추가했는데 brand/services.json 에 빠졌거나 로고 파일이 없으면 실패(종료 코드 1)합니다. 실행: node scripts/check-brand-services.js */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const nav = fs.readFileSync(path.join(root, 'global-nav.js'), 'utf8');
const logos = [...nav.matchAll(/key:\s*'([a-z0-9]+)'[^}]*?(?:logo:\s*'([a-z0-9]+)')?/g)].map(m => m[2] || m[1]).filter(k => k !== 'home');
const keys = [...new Set([...nav.matchAll(/logo:\s*'([a-z0-9]+)'/g)].map(m => m[1]).concat([...nav.matchAll(/\{\s*key:\s*'([a-z0-9]+)',\s*svc:/g)].map(m => m[1])))];
const listed = JSON.parse(fs.readFileSync(path.join(root, 'brand/services.json'), 'utf8')).services.map(s => s.key);
let bad = 0;
keys.forEach(k => { if (!listed.includes(k)) { console.log('✗ brand/services.json 에 없음: ' + k); bad++; } });
listed.forEach(k => ['on-dark', 'on-light'].forEach(m => { if (!fs.existsSync(path.join(root, 'brand', k + '-' + m + '.svg'))) { console.log('✗ 로고 파일 없음: brand/' + k + '-' + m + '.svg'); bad++; } }));
console.log(bad ? '실패 ' + bad + '건' : '이상 없음 — 서비스 ' + keys.length + '개 · 작품 목록 ' + listed.length + '개');
process.exit(bad ? 1 : 0);
