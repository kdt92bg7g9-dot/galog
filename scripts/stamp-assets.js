#!/usr/bin/env node
/* DATASMITH 정적 파일 캐시 최적화 (v2.34.33)
 *
 * 목적: Netlify 'Web requests' 절감. 기본 설정(max-age=0, must-revalidate)에서는 페이지를 열 때마다
 *       js·css·아이콘 수십 개에 대해 "바뀌었나요?" 확인 요청이 발생합니다.
 *
 * 방법: 1) HTML 이 불러오는 js/css/이미지 주소 뒤에 ?v=<파일 내용 해시> 를 붙입니다.
 *          (내용이 바뀌면 주소가 바뀌므로, 배포 후 사용자는 항상 새 파일을 받습니다.)
 *       2) 그렇게 주소가 보장되는 파일에만 _headers 에 장기 캐시(immutable)를 겁니다.
 *       3) 문자열로 직접 불러오는 등 주소가 보장되지 않는 파일은 장기 캐시에서 자동 제외합니다.
 *
 * 데이터(Supabase)·저장 로직과 무관합니다. 여러 번 실행해도 결과가 같습니다(멱등).
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['attic', 'node_modules', '.git', 'datasmith-asset', 'datasmith-asset-src', 'netlify', 'sql', 'scripts']);
const EXT = /\.(js|css|png|svg|ico|webmanifest|jpg|jpeg|webp)$/i;
// Asset(Next.js) 쪽 HTML 이 버전 없이 직접 불러오므로 항상 확인(재검증)하도록 둡니다.
const NO_LONG_CACHE = new Set(['global-nav.js', 'service-gate.js']);

function walk(dir, out) {
  for (const n of fs.readdirSync(dir, { withFileTypes: true })) {
    if (n.isDirectory()) { if (!SKIP_DIRS.has(n.name)) walk(path.join(dir, n.name), out); }
    else out.push(path.join(dir, n.name));
  }
  return out;
}
const all = walk(ROOT, []);
const htmls = all.filter(f => f.endsWith('.html'));
const hash = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 10);

const stamped = new Set();   // 루트 기준 경로
for (const h of htmls) {
  let src = fs.readFileSync(h, 'utf8');
  const out = src.replace(/\b(src|href)=(["'])([^"'#?<>]+?)(\?[^"'#<>]*)?\2/g, (m, attr, q, p, qs) => {
    if (/^(https?:)?\/\//i.test(p) || /^(mailto|tel|data|javascript):/i.test(p) || p.includes('+') || p.includes('$')) return m;
    if (!EXT.test(p)) return m;
    const abs = p.startsWith('/') ? path.join(ROOT, p) : path.resolve(path.dirname(h), p);
    if (!abs.startsWith(ROOT) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) return m;
    const rel = '/' + path.relative(ROOT, abs).split(path.sep).join('/');
    if (rel.startsWith('/asset/')) return m;
    /* 2026-11-19: global-nav.js · service-gate.js 도 내용이 바뀌면 주소가 바뀌게 꼬리표를 붙입니다(옛 파일이 남아 화면이 예전 모양으로 보이던 문제). 장기 캐시 목록에는 지금처럼 넣지 않습니다 */
    if (!NO_LONG_CACHE.has(path.basename(abs))) stamped.add(rel);
    return `${attr}=${q}${p}?v=${hash(abs)}${q}`;
  });
  if (out !== src) fs.writeFileSync(h, out);
}

// 주소가 보장되지 않는 참조(스크립트 안의 문자열, 버전 없는 HTML 참조 등)가 있으면 장기 캐시에서 제외
const texts = all.filter(f => /\.(html|js|css)$/.test(f) && !/\.min\.js$|[\\/]vendor[\\/]/.test(f));
const unsafe = new Set(), warn = [];
for (const rel of stamped) {
  const base = path.basename(rel);
  const esc = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(esc + '(?!\\?v=[0-9a-f]{10})', 'g');
  for (const t of texts) {
    const body = fs.readFileSync(t, 'utf8');
    // 주석 안의 언급은 무시
    const code = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
    if (re.test(code)) { unsafe.add(rel); warn.push(`${rel}  ← ${path.relative(ROOT, t)}`); break; }
  }
}
const longCache = [...stamped].filter(r => !unsafe.has(r)).sort();

// 자주 안 바뀌는 대용량·정적 자원(이름이 고정이라 주소 보장 불가 → 중간 기간 캐시)
const MEDIUM = ['/vendor/ocr/*'].map(p => `${p}\n  Cache-Control: public, max-age=2592000`);
// 아이콘·이미지는 브라우저가 주소(?v) 없이 직접 요청하기도 하므로 30일 캐시(장기 immutable 아님)
const isCode = p => /\.(js|css)$/i.test(p);

const START = '# >>> AUTO-CACHE (scripts/stamp-assets.js — 직접 수정하지 마세요)', END = '# <<< AUTO-CACHE';
const block = [START,
  ...longCache.map(p => `${p}\n  Cache-Control: public, max-age=${isCode(p) ? '31536000, immutable' : '2592000'}`),
  ...MEDIUM, END].join('\n\n') + '\n';
const hp = path.join(ROOT, '_headers');
let hd = fs.readFileSync(hp, 'utf8');
const re2 = new RegExp(START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?' + END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\n?');
hd = re2.test(hd) ? hd.replace(re2, block) : hd.replace(/\s*$/, '\n\n') + block;
fs.writeFileSync(hp, hd);

console.log(`[stamp] HTML ${htmls.length}개 · 주소 보장 ${stamped.size}개 · 장기 캐시 ${longCache.length}개`);
if (warn.length) console.log('[stamp] 장기 캐시 제외(버전 없는 참조 있음):\n  ' + warn.join('\n  '));
