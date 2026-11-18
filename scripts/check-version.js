/* 여러 작업 창이 동시에 고쳐도 서로 덮어쓰지 않게 막는 점검 (OPERATING_RULES 22)
   ① VERSION = CHANGELOG 맨 위 = UPDATES 맨 위
   ② VERSION 이 CHANGELOG 안의 가장 높은 판보다 낮지 않다(다른 창의 판을 덮어쓴 경우)
   ③ 바로 전 커밋의 VERSION 보다 낮지 않다(git 기록이 있을 때)
   ④ 약관·처리방침의 판 날짜 = datasmith-consent.js VER = login.html CONSENT_VER (반쯤 합쳐진 약관 수정 방지) */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const num = v => v.replace(/^v/, '').split('.').map(Number);
const cmp = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
let bad = 0; const say = m => { bad++; console.log('  · ' + m); };
const ver = rd('VERSION').trim();
const top = f => (rd(f).match(/^## v([\d.]+)/m) || [])[1];
if (top('CHANGELOG.md') !== ver) say(`CHANGELOG.md 맨 위(v${top('CHANGELOG.md')})가 VERSION(v${ver})과 달라요`);
if (top('UPDATES.md') !== ver) say(`UPDATES.md 맨 위(v${top('UPDATES.md')})가 VERSION(v${ver})과 달라요`);
const all = [...rd('CHANGELOG.md').matchAll(/^## v([\d.]+)/gm)].map(m => m[1]);
const max = all.reduce((a, b) => cmp(a, b) >= 0 ? a : b, '0');
if (cmp(ver, max) < 0) say(`VERSION(v${ver})이 기록의 가장 높은 판(v${max})보다 낮아요 — 다른 작업 창의 판을 덮어썼을 수 있어요`);
try {
  const prev = execSync('git show HEAD~1:VERSION', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  if (prev && cmp(ver, prev) < 0) say(`바로 전 커밋(v${prev})보다 판이 낮아졌어요(v${ver})`);
} catch (e) { /* 얕은 기록이면 건너뜀 */ }
const ed = s => { const m = s.match(/(\d{4})년 (\d{1,2})월 (\d{1,2})일판/); return m && `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; };
const t = ed(rd('policies/terms.html')), p = ed(rd('policies/privacy.html'));
/* 같은 판을 보완해 다시 동의받을 때는 날짜 끝에 글자를 붙입니다(예: 2026-11-21b) — 날짜 부분만 견줍니다. 두 파일의 글자까지 같은지는 아래에서 따로 봅니다 */
const cv = (rd('datasmith-consent.js').match(/var VER = '([\d-]+)[a-z]?'/) || [])[1];
const lv = (rd('login.html').match(/CONSENT_VER='([\d-]+)[a-z]?'/) || [])[1];
if (!(t && t === p && p === cv && cv === lv)) say(`약관 판(${t})·처리방침 판(${p})·다시 동의받기 VER(${cv})·가입 화면 CONSENT_VER(${lv})가 서로 달라요`);
if (bad) { console.log(`\n판 점검: 고칠 곳 ${bad}개`); process.exit(1); }
console.log(`판 점검: 통과 (v${ver}, 약관·처리방침 ${t}판)`);

{ const a = (rd('datasmith-consent.js').match(/var VER = '([^']+)'/) || [])[1], b = (rd('login.html').match(/CONSENT_VER='([^']+)'/) || [])[1]; if (a !== b) { console.error('✗ 다시 동의받기 VER(' + a + ')와 가입 화면 CONSENT_VER(' + b + ')가 달라요'); process.exit(1); } }
