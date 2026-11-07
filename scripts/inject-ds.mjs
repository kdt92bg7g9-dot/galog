// 빌드된 정적 산출물에 DATASMITH 디자인 시스템 링크를 주입합니다.
// (Next.js 가 datasmith-asset/ 를 재생성하면 <head> 주입이 사라지므로 빌드 후 반드시 실행)
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] || 'datasmith-asset';
const CSS = '<link rel="stylesheet" href="/datasmith-ds.css?v=3.0.0"><link rel="stylesheet" href="/datasmith-asset/assets/asset-ds.css?v=3.0.0">';
const JS = '<script src="/datasmith-ds.js?v=3.0.0" defer></script>';

function walk(p) {
  for (const name of readdirSync(p)) {
    const f = join(p, name);
    if (statSync(f).isDirectory()) { walk(f); continue; }
    if (!f.endsWith('.html')) continue;
    let s = readFileSync(f, 'utf8');
    if (s.includes('datasmith-ds.css')) continue;
    s = s.replace(/<html([^>]*)>/, (m, a) => a.includes('data-ds-service') ? m : `<html${a} data-ds-service="asset" data-ds-scheme="dark">`);
    s = s.replace('</head>', CSS + '</head>');
    s = s.replace('</body>', JS + '</body>');
    writeFileSync(f, s);
  }
}
walk(dir);
console.log('[DS] 디자인 시스템 링크 주입 완료:', dir);
