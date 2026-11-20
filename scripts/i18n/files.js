/* DATASMITH 영어판 — 어떤 파일을 번역하는지, 번역표를 어떻게 묶는지 */
'use strict';
const fs = require('fs'), path = require('path');

// 배포에 올라가지 않는 것(pages.yml 의 rsync 제외 목록과 같게) + Lifeties(별개 프로젝트)
// 한국어판에만 있는 서비스 폴더(2026-11-16 계획 — 영어판은 build-locales 가 안내 한 장으로 바꿈)
const KR_ONLY_TOP = new Set(['ledger', 'baby', 'care', 'closed-test']);
const SKIP_TOP = new Set(['.git', 'attic', '.github', '_site', 'node_modules', 'datasmith-asset-src', 'netlify', 'sql',
  'scripts', 'docs', 'lifeties', 'i18n', '.well-known', 'vendor']);
const SKIP_FILES = new Set(['admin-lifeties.html', 'netlify.toml', 'package.json', 'package-lock.json', '_headers', '_redirects']);
const SKIP_PATH = [/^intro-media\/src\//, /(^|\/)vendor\//, /(^|\/)tesseract\//, /\.min\.(js|css)$/, /(^|\/)node_modules\//];
const EXT = /\.(html|js|mjs|css|json|webmanifest)$/i;

function listSiteFiles(root) {
  const out = [];
  (function walk(dir, rel) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (!rel && (SKIP_TOP.has(e.name) || SKIP_FILES.has(e.name))) continue;
      if (SKIP_PATH.some(re => re.test(r + (e.isDirectory() ? '/' : '')))) continue;
      if (e.isDirectory()) walk(path.join(dir, e.name), r);
      else if (EXT.test(e.name)) out.push(r);
    }
  })(root, '');
  return out.sort();
}

// 번역표 묶음: 서비스 폴더는 폴더 이름, 루트 파일은 성격별
function groupOf(rel) {
  const top = rel.split('/')[0];
  if (rel.includes('/')) {
    if (top === 'policies') return 'policies';
    return top;                       // asset, pet, cv, workout, envelope, business, community, ...
  }
  if (/^admin-/.test(rel)) return 'admin';
  return 'common';
}

function loadDicts(dir) {
  const d = {};
  if (!fs.existsSync(dir)) return d;
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) d[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  return d;
}

// 한글이 화면 글이 아니라 「엔진이 아는 말」인 파일 — 번역하지 않고 배포 때 \u 로만 적음(뜻 그대로)
const CODE_ONLY = new Set(['datasmith-qa-en.js']);
// 영어판 전용 본문: i18n/en/main/<경로> 가 있으면 그 파일의 <main class="doc">…</main> 를 통째로 바꿔 끼움
// (영어 약관·처리방침처럼 번역이 아니라 영어판 기준으로 따로 쓴 글. 머리·꼬리는 사전으로 번역)
function enMain(rel, src) {
  const p = path.join(__dirname, '..', '..', 'i18n', 'en', 'main', rel);
  if (!fs.existsSync(p)) return src;
  const body = fs.readFileSync(p, 'utf8').trim();
  return src.replace(/<main class="doc">[\s\S]*<\/main>/, () => body);
}
// 사전에 있는 모든 원문(통째 번역 여부 확인용)
function allKeys(dicts) {
  const set = new Set();
  for (const [g, d] of Object.entries(dicts)) {
    if (!d || typeof d !== 'object' || g === '_replace') continue;
    for (const [k, v] of Object.entries(d)) {
      if (k[0] === '@' && v && typeof v === 'object') { for (const [k2, v2] of Object.entries(v)) if (typeof v2 === 'string' && (v2 || k[1] !== 'c')) set.add(k2); }
      else if (typeof v === 'string' && v) set.add(k);
    }
  }
  return set;
}
// Asset(Next.js) 화면 조각 파일 이름의 해시는 빌드마다 바뀔 수 있어, 파일별 번역·바꾸기 열쇠에서는 해시를 뺍니다.
function scopeOf(rel) { return /^asset\/_next\//.test(rel) ? rel.replace(/-[0-9a-f]{16}(\.js)$/, '$1') : rel; }
module.exports = { scopeOf, allKeys, CODE_ONLY, listSiteFiles, groupOf, loadDicts, SKIP_TOP, enMain };
