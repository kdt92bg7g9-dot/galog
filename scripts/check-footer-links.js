#!/usr/bin/env node
/* 모든 화면의 법적·정책 링크 순서가 같은지 검사합니다. (순서: BI/CI 소개 → 개인정보 처리방침 → 이용약관 → 커뮤니티 정책 → 버전 관리)
   data-ds-links 묶음과 정책/소개/버전 화면의 상단·하단 링크, 사이드 메뉴(os-drawer.js)를 확인합니다. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const ORDER = ['/brand.html', '/policies/privacy.html', '/policies/terms.html', '/policies/community.html', '/version.html'];
let bad = 0, n = 0;
function hrefs(html) { return [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1].replace(/^https?:\/\/datasmith\.co\.kr/, '')); }
function check(file, html) {
  const re = /<([a-z]+)[^>]*\bdata-ds-links\b[^>]*>([\s\S]*?)<\/\1>/g; let m;
  while ((m = re.exec(html))) {
    n++;
    const core = hrefs(m[2]).filter(h => ORDER.includes(h));
    if (core.join() !== ORDER.join()) { bad++; console.error('✗ ' + file + ' → ' + core.join(' , ')); }
  }
}
for (const f of ['index.html', 'welcome.html', 'account.html', 'version.html', 'brand.html', 'os-drawer.js', 'policies/terms.html', 'policies/privacy.html', 'policies/community.html']) {
  const p = path.join(root, f); if (fs.existsSync(p)) check(f, fs.readFileSync(p, 'utf8'));
}
if (!n) { console.error('✗ data-ds-links 묶음을 찾지 못했습니다'); process.exit(1); }
if (bad) { console.error('링크 순서 오류 ' + bad + '건'); process.exit(1); }
console.log('✓ 링크 묶음 ' + n + '개 모두 동일한 순서');
