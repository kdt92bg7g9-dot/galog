/* global-nav.js 등 스크립트 안에서 불러오는 공통 파일 주소의 꼬리표(?v=)를 파일 내용 해시로 맞춥니다.
   이유: 꼬리표가 그대로면 이미 방문한 이용자의 브라우저가 옛 파일을 계속 써서, 새 화면과 옛 모양이 섞여 깨져 보입니다(v3.14.0 운영 반영 때 발생).
   사용: node scripts/stamp-nav.js   (stamp-assets.js 보다 먼저 실행) */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const FILES = ['global-nav.js', 'datasmith-unify.js', 'datasmith-os.js', 'tutorial.js', 'service-gate.js', 'datasmith-theme.js'];
let total = 0;
for (const f of FILES) {
  const p = path.join(ROOT, f); if (!fs.existsSync(p)) continue;
  let s = fs.readFileSync(p, 'utf8'), n = 0;
  s = s.replace(/(['"])(\/[A-Za-z0-9_\/.-]+\.(?:js|css))(\?v=[A-Za-z0-9._-]*)?\1/g, (m, q, url) => {
    const t = path.join(ROOT, url); if (!fs.existsSync(t) || /^\/(datasmith-asset|vendor)\//.test(url)) return m;
    const h = crypto.createHash('md5').update(fs.readFileSync(t)).digest('hex').slice(0, 10), out = q + url + '?v=' + h + q;
    if (out !== m) n++; return out;
  });
  if (n) { fs.writeFileSync(p, s); total += n; }
}
console.log('[stamp-nav] 꼬리표 갱신 ' + total + '곳');
