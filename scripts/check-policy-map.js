/* 약관 · 처리방침 함께 고치기 점검(2026-11-25 대표 「기능이 바뀌면 약관 · 처리방침도 반드시 같이 — 법적 문제는 절대 없어야」)
   서버로 보내거나 서버에서 읽는 길(rpc 함수 · 표), 휴대폰 권한(Info.plist · AndroidManifest), 앱 확장(위젯 등)이 새로 생기면 배포를 멈춥니다.
   화면에서 받는 개인정보(2026-11-25 넓힘): 메일 · 전화 · 파일(사진) 입력 칸, 「수집 · 이용」 동의 글이 새 화면 · 새 종류로 생겨도 멈춥니다(screen — 「파일:종류」).
   새 항목이 나오면: ① 처리방침(policies/ · 다음 판 upcoming/)과 필요하면 약관에 적었는지 확인 ② docs/policy-map.json 에 그 이름과 「어디에 적었는지」를 더함.
   node scripts/check-policy-map.js            점검
   node scripts/check-policy-map.js --baseline 지금 상태를 기준으로 저장(처음 한 번 · 대표 확인 뒤에만) */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), MAP = path.join(ROOT, 'docs', 'policy-map.json');
const SKIP = /(^|\/)(node_modules|attic|vendor|_site|datasmith-asset-src|lifeties|ewtest|\.git|i18n|ledger\/parts|sql|scripts|docs)(\/|$)/;
function walk(d, out) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n), r = path.relative(ROOT, p); if (SKIP.test(r)) continue; const st = fs.statSync(p); if (st.isDirectory()) walk(p, out); else if (/\.(js|html)$/.test(n)) out.push(p); } return out; }
const found = { rpc: {}, table: {}, perm: {}, ext: {}, screen: {} };
const SCREEN = [['email', /type=[\\'"]?email|inputmode=[\\'"]?email/], ['tel', /type=[\\'"]?tel\b|inputmode=[\\'"]?tel/], ['file', /type=[\\'"]?file\b/], ['consent', /수집\s*·?\s*이용[^<'"]{0,12}동의/]];
for (const f of walk(ROOT, [])) {
  const s = fs.readFileSync(f, 'utf8'), r = path.relative(ROOT, f);
  for (const m of s.matchAll(/\.rpc\(\s*['"]([a-z0-9_]+)['"]/g)) (found.rpc[m[1]] = found.rpc[m[1]] || []).push(r);
  for (const m of s.matchAll(/\.from\(\s*['"]([a-z0-9_]+)['"]\s*\)/g)) (found.table[m[1]] = found.table[m[1]] || []).push(r);
  for (const m of s.matchAll(/\/rest\/v1\/rpc\/([a-z0-9_]+)/g)) (found.rpc[m[1]] = found.rpc[m[1]] || []).push(r);   /* 주소로 부르는 함수(반려동물 등) */
  for (const m of s.matchAll(/\/rest\/v1\/(?!rpc\/)([a-z0-9_]+)[?'"\/]/g)) (found.table[m[1]] = found.table[m[1]] || []).push(r);
  for (const [k, re] of SCREEN) if (re.test(s)) found.screen[r + ':' + k] = [r];   /* 화면에서 받는 개인정보 */
  for (const m of s.matchAll(/\/functions\/v1\/([a-z0-9_-]+)/g)) (found.rpc['fn:' + m[1]] = found.rpc['fn:' + m[1]] || []).push(r);   /* 서버 함수(Edge Function) */
}
function scanNative(dir) { if (!fs.existsSync(dir)) return; (function w(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (/node_modules|Pods|build/.test(p)) continue; const st = fs.statSync(p);
  if (st.isDirectory()) { if (/\.appex$|Widget|Extension$/.test(n)) found.ext[n] = [path.relative(ROOT, p)]; w(p); }
  else if (/Info\.plist$|AndroidManifest\.xml$/.test(n)) { const s = fs.readFileSync(p, 'utf8'); for (const m of s.matchAll(/<key>(NS[A-Za-z]+UsageDescription)<\/key>/g)) found.perm[m[1]] = [path.relative(ROOT, p)]; for (const m of s.matchAll(/android\.permission\.([A-Z_]+)/g)) found.perm['android.' + m[1]] = [path.relative(ROOT, p)]; } } })(dir); }
scanNative(path.join(ROOT, 'native'));
if (process.argv.includes('--baseline') || process.argv.includes('--screen')) {
  const o = {}; for (const k of Object.keys(found)) { o[k] = (process.argv.includes('--screen') && k !== 'screen') ? (JSON.parse(fs.readFileSync(MAP, 'utf8'))[k] || {}) : {}; if (process.argv.includes('--screen') && k !== 'screen') continue; for (const n of Object.keys(found[k]).sort()) o[k][n] = '기준선(2026-11-25) — 처리방침 반영 여부는 기존 판 기준'; }
  fs.writeFileSync(MAP, JSON.stringify(o, null, 1) + '\n'); console.log('[policy-map] 기준선 저장: ' + Object.keys(found).map(k => k + ' ' + Object.keys(found[k]).length).join(' · ')); process.exit(0);
}
const map = fs.existsSync(MAP) ? JSON.parse(fs.readFileSync(MAP, 'utf8')) : {};
const NAME = { rpc: '서버 함수', table: '서버 표', perm: '휴대폰 권한', ext: '앱 확장(위젯 등)', screen: '화면 입력(개인정보)' }, bad = [];
for (const k of Object.keys(found)) for (const n of Object.keys(found[k])) if (!(map[k] || {})[n]) bad.push(NAME[k] + ' 「' + n + '」 — ' + found[k][n].slice(0, 2).join(', '));
if (bad.length) {
  console.log('\n약관 · 처리방침 점검: 새로 생긴 길 ' + bad.length + '개 — 처리방침(필요하면 약관)에 적고 docs/policy-map.json 에 「어디에 적었는지」를 더한 뒤 올리시길 바랍니다.');
  bad.forEach(b => console.log('  · ' + b)); process.exit(1);
}
console.log('[policy-map] 서버 함수 ' + Object.keys(found.rpc).length + ' · 표 ' + Object.keys(found.table).length + ' · 권한 ' + Object.keys(found.perm).length + ' · 앱 확장 ' + Object.keys(found.ext).length + ' · 화면 입력 ' + Object.keys(found.screen).length + ' — 새로 생긴 길 없음');
