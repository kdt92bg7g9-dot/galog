#!/usr/bin/env node
/* DATASMITH 테스트(스테이징) 사이트 빌드 — 실서비스 코드를 그대로 쓰되 "다른 서버(테스트용 Supabase)"를 바라보게 바꿉니다.
   사용: STAGING_SUPABASE_HOST=xxxx.supabase.co STAGING_SUPABASE_KEY=sb_publishable_... node scripts/build-staging.js <입력폴더> <출력폴더>
   하는 일
     1) 모든 텍스트 파일에서 실서비스 Supabase 주소·공개 키를 테스트용으로 치환 (코드를 따로 관리하지 않습니다)
     2) 모든 화면 상단에 「TEST 환경」 띠를 표시하고, 검색 노출을 막습니다(noindex·robots)
     3) 안전 점검: 결과물에 실서비스 주소·키가 한 글자라도 남아 있으면 실패(= 테스트 사이트가 실 데이터에 닿는 사고 방지)
   공개 키(publishable)는 원래 브라우저에 공개되는 값이라 저장소 변수로 두어도 됩니다. 비밀 키(service_role)는 절대 넣지 않습니다. */
const fs = require('fs'), path = require('path');
const PROD_HOST = 'rnyfvhttbqkuaixotloc.supabase.co', PROD_REF = 'rnyfvhttbqkuaixotloc';
const PROD_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
const [IN, OUT] = process.argv.slice(2);
const H = (process.env.STAGING_SUPABASE_HOST || '').trim(), K = (process.env.STAGING_SUPABASE_KEY || '').trim();
function die(m) { console.error('✗ ' + m); process.exit(1); }
if (!IN || !OUT) die('사용법: node scripts/build-staging.js <입력폴더> <출력폴더>');
if (!/^[a-z0-9]{15,25}\.supabase\.co$/.test(H)) die('STAGING_SUPABASE_HOST 가 올바르지 않습니다(예: abcdefghijklmnopqrst.supabase.co).');
if (H === PROD_HOST) die('테스트 주소가 실서비스와 같습니다. 새 Supabase 프로젝트가 필요합니다.');
if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(K) || K === PROD_KEY) die('STAGING_SUPABASE_KEY 는 테스트 프로젝트의 publishable 키여야 합니다(실서비스 키 불가, service_role 키 절대 불가).');
fs.rmSync(OUT, { recursive: true, force: true }); fs.cpSync(IN, OUT, { recursive: true });
const TEXT = /\.(html|js|mjs|css|json|webmanifest|txt|xml|svg|map|toml)$|^_headers$|^_redirects$/;
const BANNER = '<script src="/datasmith-envbanner.js"></script>';
let changed = 0, pages = 0;
(function walk(d) {
  for (const n of fs.readdirSync(d)) {
    const p = path.join(d, n), st = fs.statSync(p);
    if (st.isDirectory()) { walk(p); continue; }
    if (!TEXT.test(n) || st.size > 20 * 1024 * 1024) continue;
    let s = fs.readFileSync(p, 'utf8'), o = s;
    s = s.split(PROD_HOST).join(H).split(PROD_KEY).join(K).split(PROD_REF).join(H.split('.')[0]);
    if (/\.html$/.test(n)) {
      pages++;
      if (!/name=["']robots["']/.test(s)) s = s.replace(/<head([^>]*)>/i, '<head$1><meta name="robots" content="noindex,nofollow">');
      if (/<\/body>/i.test(s)) s = s.replace(/<\/body>/i, BANNER + '</body>'); else s += BANNER;
    }
    if (s !== o) { fs.writeFileSync(p, s); changed++; }
  }
})(OUT);
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(OUT, 'datasmith-envbanner.js'), `(function(){if(document.getElementById('ds-env'))return;var b=document.createElement('div');b.id='ds-env';b.setAttribute('role','note');
b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:2147483600;padding:5px 10px;text-align:center;font:600 12px/1.5 system-ui,sans-serif;background:#F2C94C;color:#1A1A1A;letter-spacing:.02em;pointer-events:none';
b.textContent='TEST 환경 — 실제 서비스가 아닙니다. 입력한 데이터는 예고 없이 삭제될 수 있어요. 실제 개인정보는 입력하지 마세요.';
(document.body||document.documentElement).appendChild(b);try{document.documentElement.style.setProperty('--ds-env-h','28px');document.body.style.paddingTop=(parseInt(getComputedStyle(document.body).paddingTop)||0)+28+'px'}catch(e){}})();`);
// 헤더 파일: 검색 노출 차단 추가(Cloudflare Pages 등 _headers 를 지원하는 곳에서 적용)
const hp = path.join(OUT, '_headers'); fs.writeFileSync(hp, (fs.existsSync(hp) ? fs.readFileSync(hp, 'utf8') + '\n' : '') + '/*\n  X-Robots-Tag: noindex, nofollow\n');
// 안전 점검
let leaks = [];
(function walk(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n), st = fs.statSync(p); if (st.isDirectory()) { walk(p); continue; } if (!TEXT.test(n) && n !== '_headers') continue; const s = fs.readFileSync(p, 'utf8'); if (s.includes(PROD_REF) || s.includes(PROD_KEY)) leaks.push(p); } })(OUT);
if (leaks.length) die('실서비스 주소/키가 남아 있습니다(중단): ' + leaks.slice(0, 5).join(', '));
console.log('✓ 테스트 사이트 생성 · 화면 ' + pages + '개 · 치환한 파일 ' + changed + '개 · 실서비스 주소/키 잔존 0');
