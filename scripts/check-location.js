#!/usr/bin/env node
/* 위치정보 약속 자동 점검 — 「위치는 이 기기 안에서만 쓰고 서버·외부로 보내지 않는다」가 코드에서 깨지지 않게 막는다.
   1) 위치 API(geolocation)는 허용 목록의 파일에서만 쓴다  2) 그 파일 안에서 좌표(lat/lon/coords)를 네트워크·DB 저장 호출과 한 줄에 같이 쓰지 않는다
   3) latitude/longitude 같은 좌표 이름이 허용 목록 밖의 화면 코드에 나타나지 않는다. 위반하면 실패(종료코드 1) → 새 위치 기능은 법적 검토(위치정보법) 뒤에 허용 목록을 고친다. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['node_modules', 'attic', '.git', '.next', 'out', '_site', '_staging', 'datasmith-asset', 'datasmith-asset-src', 'vendor', 'intro-media', 'sql', 'docs', 'policies', 'scripts']);
const ALLOW = new Set(['pet/js/walkgps.js', 'workout/flows.js', 'pet/js/walkweather.js']);   /* walkweather: 산책 날씨 — 이용자가 「위치 허용하고 날씨 보기」를 누른 때만, 기기 안에서 가장 가까운 도시만 찾음(좌표 저장 · 전송 없음, 2026-11-24 대표 결정) */
const SINK = /(fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|\.rpc\s*\(|\.insert\s*\(|\.upsert\s*\(|\.update\s*\(|\.from\s*\()/;
const COORD = /(\.coords\b|\blatitude\b|\blongitude\b|\bpt\.lat\b|\bpt\.lon\b|\b(?:a|b)\.lat\b|\b(?:a|b)\.lon\b|\bLAT\b|\bLNG\b)/;
const bad = [];
function walk(d) {
  for (const n of fs.readdirSync(d)) {
    if (SKIP.has(n)) continue; const f = path.join(d, n), st = fs.statSync(f);
    if (st.isDirectory()) { walk(f); continue; }
    if (!/\.(js|mjs|html)$/.test(n) || /\.min\.js$/.test(n)) continue;
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    const txt = fs.readFileSync(f, 'utf8');
    const geo = /navigator\.geolocation|\bgeolocation\b/.test(txt);
    if (geo && !ALLOW.has(rel)) bad.push(rel + ' — 허용 목록 밖에서 위치 API 사용');
    if (!ALLOW.has(rel) && /\blatitude\b|\blongitude\b/.test(txt) && !/\.svg/.test(rel)) bad.push(rel + ' — 좌표 이름(latitude/longitude) 사용 (허용 목록 밖)');
    if (ALLOW.has(rel)) txt.split('\n').forEach((ln, i) => { if (SINK.test(ln) && COORD.test(ln)) bad.push(rel + ':' + (i + 1) + ' — 좌표와 네트워크·저장 호출이 같은 줄에 있음'); });
  }
}
walk(ROOT);
for (const a of ALLOW) if (!fs.existsSync(path.join(ROOT, a))) bad.push('허용 목록 파일 없음: ' + a);
if (bad.length) { console.error('✗ 위치정보 점검 실패\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('✓ 위치정보 점검 통과 — 위치 API 는 허용 목록 ' + ALLOW.size + '개 파일에서만 사용, 좌표와 네트워크·저장 호출이 한 줄에 함께 쓰이는 곳 없음');
