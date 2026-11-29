#!/usr/bin/env node
/* DATASMITH 한국어판(/kr) · 영어판(/en) 만들기 (2026-11-16, 배포 때 자동 실행)
 *
 *   node scripts/build-locales.js _site
 *
 * 원본은 지금처럼 한국어 하나만 둡니다. 배포할 때 이 스크립트가
 *  1) 사이트 전체를 /kr/ 아래로 옮기고, 안의 주소(/pet/ → /kr/pet/)를 고칩니다.
 *  2) /kr/ 을 /en/ 으로 복사한 뒤, 번역표(i18n/en/*.json)로 한글 조각을 영어로 바꿉니다.
 *  3) 맨 위(/)에는 언어를 골라 보내는 첫 페이지와, 옛 주소를 새 주소로 보내는 404 페이지만 둡니다.
 *     → 홈 화면 아이콘·즐겨찾기·알림 링크·이력서 열람 주소(/cv/코드)가 계속 열립니다.
 *  4) /en 안에 한글이 한 글자라도 남으면 배포를 멈추고 어디에 남았는지 알려 줍니다.
 *
 * 이용자 데이터·서버(Supabase)와는 무관합니다. 화면 파일만 바꿉니다.
 */
'use strict';
const fs = require('fs'), path = require('path');
const { segmentsFor, hasKo, parseJs } = require('./i18n/segments');
const files = require('./i18n/files');

const ROOT = path.resolve(__dirname, '..');
const SITE = path.resolve(process.argv[2] || '_site');
const STRICT = !process.argv.includes('--loose');      // --loose: 한글이 남아도 멈추지 않음(작업 중 미리보기용)
const LANGS = ['kr', 'en'];
/* 영어판 공개 여부(2026-11-16 대표 지시: 숨겨 두고 남겨 둠). false 면 /en 을 지금처럼 만들고 한글 점검까지 한 뒤, 배포 묶음에서는 뺍니다. 다시 열 때 datasmith-lang.js 의 EN_OPEN 도 true 로. */
const EN_PUBLIC = false;   /* 2026-11-27 대표 「영어 일단 닫아 놔 — 전체에」로 다시 닫음(2026-11-25 에 열었던 것). 번역 · 점검은 그대로 */
const NOTE = '<div id="ds-tr-note" role="status" style="position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 74px);transform:translateX(-50%);z-index:9999;display:none;align-items:center;gap:10px;max-width:calc(100vw - 28px);padding:8px 8px 8px 14px;border-radius:999px;background:rgba(20,20,24,.92);color:#F4F3EF;font:500 12px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)">'
  + '<span>We\'re still translating some screens into English. Thank you for your patience.</span>'
  + '<button type="button" aria-label="Close" style="border:0;background:none;color:inherit;font-size:16px;line-height:1;padding:2px 6px;cursor:pointer">&times;</button></div>'
  + '<script>(function(){try{if(localStorage.getItem("ds-tr-note"))return;var n=document.getElementById("ds-tr-note");n.style.display="flex";n.querySelector("button").onclick=function(){n.remove();try{localStorage.setItem("ds-tr-note","1")}catch(e){}}}catch(e){}})();</script>';

// 맨 위에 그대로 두는 것(언어와 무관)
const ROOT_KEEP = new Set(['CNAME', '.nojekyll', '.well-known', 'sw.js', 'lifeties', 'admin-lifeties.html', 'datasmith-envbanner.js', 'favicon.ico', 'favicon.svg', 'favicon-light.svg', 'fonts',
  'favicon-32.png', 'favicon-48.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png']);
// 맨 위에도 남기고 /kr·/en 에도 복사하는 것(옛 경로로 직접 불러오는 아이콘 등)
const ROOT_ALSO = new Set(['favicon.ico', 'favicon.svg', 'favicon-light.svg', 'favicon-32.png', 'favicon-48.png',
  'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png']);
const TEXT = /\.(html|js|mjs|css|json|webmanifest|txt|xml|md)$/i;

function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
function copyDir(a, b) { fs.cpSync(a, b, { recursive: true }); }

/* ---------- 1) /kr 로 옮기기 ---------- */
if (!fs.existsSync(path.join(SITE, 'index.html'))) { console.error('사이트 폴더가 아닙니다: ' + SITE); process.exit(1); }
const KR = path.join(SITE, 'kr');
if (fs.existsSync(KR)) { console.error('이미 /kr 이 있습니다(두 번 실행?): ' + SITE); process.exit(1); }
const tmp = path.join(SITE, '.__kr');
fs.mkdirSync(tmp);
const moved = [];
for (const name of fs.readdirSync(SITE)) {
  if (name === '.__kr') continue;
  if (ROOT_KEEP.has(name)) { if (ROOT_ALSO.has(name)) fs.copyFileSync(path.join(SITE, name), path.join(tmp, name)); continue; }
  fs.renameSync(path.join(SITE, name), path.join(tmp, name));
  moved.push(name);
}
fs.renameSync(tmp, KR);
/* 바깥에서 주소 그대로 읽는 그림(공유 미리보기 og:image · 메일 속 로고)은 맨 위 주소에도 둡니다(2026-11-17).
   /kr 로 옮긴 뒤 https://datasmith.co.kr/brand/og.png 같은 주소가 비어, 공유 그림과 메일 로고가 깨져 보였습니다. */
for (const rel of ['brand/og.png', 'brand/datasmith-on-light.png', 'brand/datasmith-on-dark.png', 'brand/pen-slash-mark.png', 'intro-media/intro-poster.jpg', 'intro-media/intro-poster-v.jpg']) {
  const from = path.join(KR, rel), to = path.join(SITE, rel);
  if (!fs.existsSync(from)) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to);
}
// sw.js 는 맨 위 하나만 씁니다(이미 받은 알림 구독이 계속 오도록). 주소 바꾸기에서 제외.
const NAMES = moved.concat([...ROOT_ALSO]).filter(n => n !== 'sw.js' && !n.startsWith('.'));

/* ---------- 주소 바꾸기 ---------- */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Asset(Next.js) 안의 "/community" 같은 앱 내부 경로는 사이트 경로와 이름이 같아도 그대로 둡니다.
const assetRoutes = fs.existsSync(path.join(KR, 'asset')) ? fs.readdirSync(path.join(KR, 'asset')) : [];

/* 주소 바꾸기 규칙
 *  - HTML 속성(href·src·action …): 모든 사이트 주소 → /kr/… (눌렀을 때 바로 그 언어로)
 *  - JS·CSS·인라인 스크립트: 파일 주소(.js·.css·.png·.json …)만 → /kr/… (불러오는 파일이 그 언어판이 되도록)
 *    '/pet/' 같은 화면 주소 문자열은 그대로 둡니다 — 코드가 주소를 비교하는 데 쓰기 때문.
 *    그 주소로 이동하면 맨 위 404 페이지가 지금 보던 언어(ds-lang-last)로 곧바로 보냅니다.
 *  - Asset(Next.js) 빌드물: 앱 기준 주소(/asset)까지 모두 → /kr/asset (앱 안 경로 이름과 겹치는 것은 제외) */
const FILE_EXT = /\.(js|mjs|css|png|svg|ico|json|webmanifest|jpe?g|webp|gif|mp4|webm|woff2?|ttf|txt|xml|md|pdf|wasm|traineddata(\.gz)?)$/i;
function pathRe(names) {
  return new RegExp('(^|[^\\w.:/\\-}\\])$])/((?:' + names.map(esc).join('|') + ')(?:/[\\w\\-./%@]*)?)(?=[?#"\'`)\\s,;\\\\]|$)', 'g');
}
const PATH_ALL = pathRe(NAMES);
const PATH_ASSET = pathRe(NAMES.filter(n => !assetRoutes.includes(n)));
const ATTR_RE = new RegExp('(\\s(?:href|src|action|poster|data-src|data-href|formaction)=(["\']))/((?:' + NAMES.map(esc).join('|') + ')(?=[/?#"\']))', 'g');

const NAV_RE = new RegExp('(\\blocation\\.href\\s*=\\s*|\\blocation\\s*=\\s*|\\blocation\\.(?:replace|assign)\\(\\s*|\\bwindow\\.open\\(\\s*)(["\'`])/((?:' + NAMES.map(esc).join('|') + ')(?=[/?#"\'`]))', 'g');
function rewritePaths(dir, lang, only) {
  let n = 0;
  for (const f of (only || walk(dir))) {
    if (!TEXT.test(f)) continue;
    const rel = path.relative(dir, f).split(path.sep).join('/');
    const isAsset = rel.startsWith('asset/');
    let s = fs.readFileSync(f, 'utf8');
    const before = s;
    if (/\.html?$/i.test(f)) {
      s = s.replace(ATTR_RE, (m, a, q, p) => { n++; return a + '/' + lang + '/' + p; });
      s = s.replace(/(\s(?:href|action)=)(["'])\/\2/g, (m, a, q) => { n++; return a + q + '/' + lang + '/' + q; });
    }
    /* 화면을 옮기는 문장(location.href = · location.replace( · location.assign( · window.open()의 주소는 /kr 을 붙여 실제 있는 주소로 바로 감
       (2026-11-29 — 예전에는 없는 주소로 간 뒤 404 화면이 다시 보냈는데, 안드로이드 앱은 404 를 「인터넷 연결 안 됨」 화면으로 바꿔 버림). 주소를 견주는 문자열과 location.origin + 주소(로그인 돌아오는 주소 — 서버 허용 목록과 같아야 함)는 그대로 두고, 그 주소에는 rename-services ⑤ 의 길잡이 화면이 있음 */
    if (!isAsset) s = s.replace(NAV_RE, (m, a, q, p) => { n++; return a + q + '/' + lang + '/' + p; });
    s = s.replace(isAsset ? PATH_ASSET : PATH_ALL, (m, pre, p) => {
      if (!isAsset && !FILE_EXT.test(p)) return m;
      n++; return pre + '/' + lang + '/' + p;
    });
    if (s !== before) fs.writeFileSync(f, s);
  }
  return n;
}

/* ---------- 2) /en 만들기 (번역 먼저, 주소는 그다음 — 번역표 열쇠가 원본 그대로 맞도록) ---------- */
const EN = path.join(SITE, 'en');
copyDir(KR, EN);
// 한국어판에만 있는 서비스(2026-11-16 대표 지시: 계획은 한국어판 먼저) — 영어판에서는 빼고, 옛 주소로 오면 안내 한 장
const KR_ONLY = ['closed-test', 'senior'];   /* 2026-11-27 시니어: 한국어판 먼저 */   /* 2026-11-25: 장부 · 육아 · 돌봄 고르기 · 도움말도 영어판에 엶(번역 끝) */   /* help: 기능 도움말(한국어판 먼저, 2026-11-20) */   /* 계획서는 영어판에도 엽니다. ledger(장부): 최고관리자 전용 미리 보기(한국어만) */
for (const d of KR_ONLY) {
  rmrf(path.join(EN, d)); fs.mkdirSync(path.join(EN, d), { recursive: true });
  fs.writeFileSync(path.join(EN, d, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Galog</title>'
    + '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F3EEE3;color:#1F1B16;font-family:system-ui,sans-serif;text-align:center;padding:24px}a{display:inline-block;margin:6px;padding:12px 20px;border-radius:14px;font-weight:700;text-decoration:none}a.p{background:#A8432F;color:#fff}a.g{border:1.5px solid #DED6C8;color:#1F1B16}p{color:#6B6359;line-height:1.6}</style></head>'
    + '<body><div><h1 style="font-size:22px">Available in Korean</h1><p>This page is currently provided in Korean only.</p><p><a class="p" href="/kr/' + d + '/">Open in Korean</a><a class="g" href="/en/">Back</a></p></div></body></html>');
}

// 영어판 업데이트 소식은 영어로 쓴 별도 파일(i18n/en/UPDATES.md)을 씁니다 — 한국어 소식이 영어판에 섞이지 않도록.
{ const u = path.join(ROOT, 'i18n/en/UPDATES.md'); if (fs.existsSync(u)) fs.copyFileSync(u, path.join(EN, 'UPDATES.md')); }
// 이용자가 보지 않는 내부 문서는 영어판에서 뺍니다.
for (const f of ['DESIGN-SYSTEM-v3.md', 'GITHUB-PAGES-SETUP.txt', 'ENV-NOTIFY-SETUP.txt', 'intro-media/README.txt']) rmrf(path.join(EN, f));
// 영어로 따로 쓴 파일(i18n/en/files/…)이 있으면 그것으로 바꿉니다(LICENSE·SECURITY.md 등).
{ const F = path.join(ROOT, 'i18n/en/files');
  if (fs.existsSync(F)) for (const f of walk(F)) { const rel = path.relative(F, f); fs.mkdirSync(path.dirname(path.join(EN, rel)), { recursive: true }); fs.copyFileSync(f, path.join(EN, rel)); } }
// 관리자 화면(운영자 전용·한국어)은 영어판에서 한국어판 관리자 화면으로 보냅니다.
for (const f of fs.readdirSync(EN)) if (/^admin-[\w-]+\.html$/.test(f) && f !== 'admin-lifeties.html') {
  fs.writeFileSync(path.join(EN, f), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Admin · DATASMITH</title>'
    + '<script>location.replace("/kr/' + f + '"+location.search+location.hash)</script></head><body style="font-family:system-ui,sans-serif;padding:24px"><p>Admin tools are available in the Korean version. <a href="/kr/' + f + '">Continue</a></p></body></html>');
}
// 약관·처리방침의 이전 판은 한국어 원문만 보관합니다 — 영어판에서는 원문으로 안내하는 한 장.
{ const A = path.join(EN, 'policies/archive');
  if (fs.existsSync(A)) for (const f of fs.readdirSync(A)) if (/\.html$/.test(f)) {
    const kind = /^privacy/.test(f) ? 'Privacy Policy' : /^terms/.test(f) ? 'Terms of Service' : 'policy';
    const d = (f.match(/(\d{4})-(\d{2})-(\d{2})/) || []);
    const when = d[0] ? new Date(Date.UTC(+d[1], +d[2] - 1, +d[3])).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '';
    fs.writeFileSync(path.join(A, f), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Previous edition · DATASMITH</title>'
      + '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0A0A0B;color:#F4F3EF;font-family:system-ui,sans-serif;text-align:center;padding:24px}a{color:#C3B4F2;font-weight:700}p{color:#9C9B97;line-height:1.6;max-width:520px}</style></head>'
      + '<body><div><h1 style="font-size:22px">Previous edition of the ' + kind + '</h1><p>The edition in effect until ' + when + ' and its full change log were published in Korean only. The Korean original is kept unchanged as the official record.</p>'
      + '<p><a href="/kr/policies/archive/' + f + '" lang="ko">Open the Korean original</a></p><p><a href="/en/policies/' + (kind === 'Privacy Policy' ? 'privacy' : 'terms') + '.html">Back to the current edition</a></p></div></body></html>');
  } }

const dicts = files.loadDicts(path.join(ROOT, 'i18n/en'));
{ const _ks = files.allKeys(dicts); require('./i18n/segments').setWholeCheck(r => _ks.has(r)); }
const REPL = dicts._replace || {};
delete dicts._replace;
function lookup(rel, raw) {
  const g = files.groupOf(rel);
  const d = dicts[g] || {};
  const ov = d['@' + files.scopeOf(rel)];
  if (ov && typeof ov[raw] === 'string') return ov[raw];   // 파일별 칸은 빈 글자("")도 의도한 번역
  if (d[raw]) return d[raw];
  // 다른 묶음에 같은 원문이 있으면 빌려 씀(공통 낱말)
  for (const k of ['common', ...Object.keys(dicts)]) if (dicts[k] && dicts[k][raw] && dicts[k][raw] !== '=') return dicts[k][raw];
  return null;
}
function uEsc(t) { return t.replace(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); }
function fitQuote(v, q) {
  // 따옴표 안에 들어갈 수 있게: 이미 \로 막힌 것은 그대로, 막히지 않은 같은 따옴표·줄바꿈만 막음
  let out = '';
  for (let i = 0; i < v.length; i++) {
    const c = v[i];
    if (c === '\\') { out += c + (v[i + 1] || ''); i++; continue; }
    if (c === q) { out += '\\' + c; continue; }
    if (c === '\n' && q !== '`') { out += '\\n'; continue; }
    out += c;
  }
  return out;
}

const missing = {};   // rel → [raw]
let applied = 0;
for (const f of walk(EN)) {
  const ext = path.extname(f).toLowerCase();
  if (!/\.(html|js|mjs|css|json|webmanifest)$/.test(ext)) continue;
  const rel = path.relative(EN, f).split(path.sep).join('/');
  let src = files.enMain(rel, fs.readFileSync(f, 'utf8'));
  if (!hasKo(src)) { fs.writeFileSync(f, src); continue; }
  let segs;
  try { segs = segmentsFor(rel, src); }
  catch (e) { (missing[rel] = missing[rel] || []).push('(읽기 실패) ' + e.message); continue; }
  let out = '', pos = 0;
  for (const s of segs) {
    out += src.slice(pos, s.start);
    pos = s.end;
    if (s.kind === 'comment') {
      // 주석은 지움(줄 주석은 줄바꿈 유지)
      out += s.html ? '' : (s.block ? '/**/' : '');
      continue;
    }
    let v = files.CODE_ONLY.has(rel) ? '=' : lookup(rel, s.raw);
    // 비교 자리의 한국어 값은 그대로(\u) — 저장된 기록과 맞춰 보는 코드가 깨지지 않게. 화면 글과 비교하는 곳은 번역표 '@cmp' 칸에 영어를 적으면 그 값을 씀
    if (s.cmp && !files.CODE_ONLY.has(rel)) { const d0 = dicts[files.groupOf(rel)] || {}; const c = d0['@cmp'] && d0['@cmp'][s.raw]; out += c ? fitQuote(c, s.quote) : uEsc(s.raw); applied++; continue; }
    if (s.kind === 'js-key') { out += '"' + uEsc(s.raw) + '"'; applied++; continue; }
    if (s.kind === 'js-id') { out += uEsc(s.raw); applied++; continue; }
    // 따옴표 객체 키: 사전에 번역이 있으면 그대로 쓰고(화면에 나오는 키), 없으면 찾아보기용 값으로 보고 \u 로 둠
    if (s.key && lookup(rel, s.raw) == null) { out += uEsc(s.raw); applied++; continue; }
    // 정규식(입력·서버 글 알아보기용, 화면에 보이지 않음)과 「=」(코드가 쓰는 값)은 뜻을 그대로 두고 한글만 \u 로 적음
    if ((v == null && s.kind === 'js-re') || v === '=') {
      if (s.kind === 'js-re' || s.kind === 'js-str' || s.kind === 'js-tpl' || s.kind === 'js-q') { out += uEsc(s.raw); applied++; continue; }
    }
    if (v == null) { (missing[rel] = missing[rel] || []).push(s.raw); out += s.raw; continue; }
    if (s.kind === 'js-str' || s.kind === 'css-str') v = fitQuote(v, s.quote);
    else if (s.kind === 'js-q' && s.quote && s.quote !== '`') { let o = 0; v = fitQuote(v.replace(/"/g, () => (o++ % 2 ? '\u201D' : '\u201C')), s.quote); } // 긴 문자열 조각: 안쪽이 JSON 일 수 있어 곧은 큰따옴표는 둥근 따옴표로
    else if (s.kind === 'js-tpl' || s.kind === 'js-q') { if (!/(^|[^\\])`/.test(s.raw)) v = fitQuote(v, '`'); }   // 조각 안에 겹친 템플릿의 ` 가 이미 있으면(코드) 번역에서도 그대로 둠(2026-11-25 — 막으면 문법이 깨짐)
    else if (s.kind === 'html-attr') v = v.replace(/"/g, '&quot;');
    out += v;
    applied++;
  }
  out += src.slice(pos);
  if (/\.html?$/.test(ext)) {
    out = out.replace(/(<html\b[^>]*\blang=)(["'])ko\2/i, '$1$2en$2');
  }
  // 한글이 아닌 한국식 요소(₩ 금액 예시·한국어 영상 등)는 i18n/en/_replace.json 에서 파일별로 바꿈
  for (const [from, to] of (REPL[files.scopeOf(rel)] || [])) out = out.split(from).join(to);
  if (/\.(js|mjs)$/.test(ext) && out !== src) {
    try { parseJs(out); } catch (e) { (missing[rel] = missing[rel] || []).push('(번역 후 문법 오류) ' + e.message); }
  }
  fs.writeFileSync(f, out);
}
const nKr = rewritePaths(KR, 'kr');
const nEn = rewritePaths(EN, 'en');
// Asset(Next.js) 의 index.txt 는 index.html 안 self.__next_f.push 자료를 이어 붙인 것과 같습니다 —
// 번역·주소 고침이 끝난 영어 html 에서 다시 만들어 화면 이동 때도 영어가 보이게 합니다.
for (const f of (fs.existsSync(path.join(EN, 'asset')) ? walk(path.join(EN, 'asset')) : [])) {   /* 옛 가계부(asset)는 2026-11-20 닫음 — 폴더가 없으면 건너뜀 */
  if (!/index\.txt$/.test(f)) continue;
  const h = f.replace(/\.txt$/, '.html'); if (!fs.existsSync(h)) continue;
  const html = fs.readFileSync(h, 'utf8'); let s = '', ok = true; const re = /self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g; let m;
  while ((m = re.exec(html))) { try { const a = JSON.parse(m[1]); if (a[0] === 1) s += a[1]; } catch (e) { ok = false; } }
  if (ok && s) fs.writeFileSync(f, s); else (missing[path.relative(EN, f)] = missing[path.relative(EN, f)] || []).push('(index.txt 다시 만들기 실패)');
}
// 영어판: 구글 글꼴 대신 사이트가 직접 주는 글꼴(/fonts/en, 라틴 글자만) — 이용자 IP 가 글꼴 서버로 넘어가지 않게
const GFONT = [
  ['Hahmlet:wght@500;600;700;800&family=IBM+Plex+Sans+KR', 'hahmlet-plex'],
  ['Space+Grotesk:', 'space'],
  ['Noto+Sans+KR:', 'noto-sans'],
  ['IBM+Plex+Mono:', 'plex-serif'],
  ['Bebas+Neue&', 'snap'],
];
let nFont = 0;
for (const f of walk(EN)) {
  if (!/\.(html?|js|css)$/.test(f)) continue;
  let s = fs.readFileSync(f, 'utf8'); const b = s;
  s = s.replace(/<link\b[^>]*href=["']https:\/\/fonts\.(?:googleapis|gstatic)\.com\/?["'][^>]*>\s*/gi, '');
  s = s.replace(/https:\/\/fonts\.googleapis\.com\/css2\?family=([^"'\s)>]+)/g, (m, q) => {
    const hit = GFONT.find(([k]) => q.replace(/&amp;/g, '&').startsWith(k));
    if (!hit) { (missing[path.relative(EN, f)] = missing[path.relative(EN, f)] || []).push('(구글 글꼴 짝 없음) ' + q); return m; }
    nFont++; return '/fonts/en/' + hit[1] + '.css';
  });
  if (s !== b) fs.writeFileSync(f, s);
}
// Lifeties(별개 프로젝트)는 맨 위 그대로 두되, 함께 쓰는 공통 파일은 한국어판(/kr)을 불러오게
{
  const lt = [];
  if (fs.existsSync(path.join(SITE, 'lifeties'))) lt.push(...walk(path.join(SITE, 'lifeties')));
  if (fs.existsSync(path.join(SITE, 'admin-lifeties.html'))) lt.push(path.join(SITE, 'admin-lifeties.html'));
  rewritePaths(SITE, 'kr', lt);
}
// 한국어판·영어판 표시 + 마지막으로 쓴 언어 기억(옛 주소·화면 주소로 이동할 때 같은 언어로 보내기 위해) + 검색엔진용 언어 짝
for (const [lang, dir] of [['kr', KR], ['en', EN]]) {
  for (const f of walk(dir)) {
    if (!/\.html?$/.test(f)) continue;
    const rel = path.relative(dir, f).split(path.sep).join('/');
    const urlPath = '/' + rel.replace(/(^|\/)index\.html$/, '$1');
    let s = fs.readFileSync(f, 'utf8');
    let t = s.replace(/<html\b([^>]*)>/i, (m, a) => /data-ds-lang=/.test(a) ? m : '<html' + a + ' data-ds-lang="' + lang + '">');
    const head = '<script>try{localStorage.setItem("ds-lang-last","' + lang + '")}catch(e){}</script>'
      + '<link rel="alternate" hreflang="ko" href="https://galog.kr/kr' + urlPath + '">'
      + (EN_PUBLIC ? '<link rel="alternate" hreflang="en" href="https://galog.kr/en' + urlPath + '">' : '');
    if (!/ds-lang-last"/.test(t)) t = t.replace(/<head\b[^>]*>/i, m => m + head);
    // 번역 중(--loose)인 영어판: 화면 아래에 작은 안내(닫으면 이 기기에서 다시 안 보임)
    if (lang === 'en' && !STRICT && !/id="ds-tr-note"/.test(t)) t = t.replace(/<\/body>/i, NOTE + '</body>');
    if (t !== s) fs.writeFileSync(f, t);
  }
  // 설치형 앱(홈 화면 아이콘) 시작 주소를 그 언어의 홈으로
  for (const f of walk(dir)) {
    if (!/\.webmanifest$/.test(f)) continue;
    try {
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      const pre = '/' + lang;
      for (const k of ['start_url']) if (typeof j[k] === 'string' && j[k].startsWith('/') && !j[k].startsWith(pre + '/')) j[k] = pre + j[k];
      if (lang === 'en' && typeof j.id === 'string' && j.id.startsWith('/')) j.id = '/en' + j.id;
      (j.shortcuts || []).forEach(x => { if (typeof x.url === 'string' && x.url.startsWith('/')) x.url = pre + x.url; });
      (j.icons || []).forEach(x => { if (typeof x.src === 'string' && /^\/(?!kr\/|en\/)/.test(x.src)) x.src = pre + x.src; });
      fs.writeFileSync(f, JSON.stringify(j, null, 2));
    } catch (e) {}
  }
}

/* ---------- 3) 맨 위 첫 페이지 · 404 ---------- */
const tpl = p => fs.readFileSync(path.join(ROOT, 'scripts/i18n', p), 'utf8');
fs.writeFileSync(path.join(SITE, 'index.html'), tpl('root-index.html').replace('/*__EN_OPEN__*/false', String(EN_PUBLIC)));
fs.writeFileSync(path.join(SITE, '404.html'), tpl('root-404.html').replace('/*__NAMES__*/', JSON.stringify(NAMES)).replace('/*__EN_OPEN__*/false', String(EN_PUBLIC)));
// 옛 홈 화면 아이콘(설치형 앱)이 쓰는 맨 위 manifest — 시작 주소 "/" 는 첫 페이지가 언어에 맞게 보냄
fs.copyFileSync(path.join(ROOT, 'manifest.webmanifest'), path.join(SITE, 'manifest.webmanifest'));
fs.writeFileSync(path.join(SITE, 'robots.txt'), 'User-agent: *\nAllow: /\n');
// 광고 계정 확인용(사이트 주인 확인) — 쿠키 · 바깥 코드 없음. 광고 코드는 처리방침 개정 시행 뒤에만 넣는다
fs.writeFileSync(path.join(SITE, 'ads.txt'), 'google.com, pub-5981177792420710, DIRECT, f08c47fec0942fa0\n');
// 앱 광고(AdMob) 확인용 — 장터에 적은 개발자 사이트(galog.kr) 맨 위에 있어야 함(2026-11-26)
fs.writeFileSync(path.join(SITE, 'app-ads.txt'), 'google.com, pub-5981177792420710, DIRECT, f08c47fec0942fa0\n');

/* ---------- 4) /en 에 한글이 남았는지 ---------- */
const left = [];
for (const f of walk(EN)) {
  if (!TEXT.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8');
  if (hasKo(s)) left.push(path.relative(EN, f));
}
const missCount = Object.values(missing).reduce((a, b) => a + b.length, 0);
console.log(`[locales] 주소 고침 /kr ${nKr}곳·/en ${nEn}곳 · /en 글꼴 ${nFont}곳 · /en 번역 ${applied}곳 적용 · 번역 없음 ${missCount}곳 · 한글 남은 파일 ${left.length}개`);
if (missCount || left.length) {
  const lines = [];
  for (const [rel, arr] of Object.entries(missing)) {
    lines.push('  ' + rel + ' (' + arr.length + ')');
    arr.slice(0, 3).forEach(r => lines.push('      · ' + r.slice(0, 90).replace(/\n/g, ' ')));
  }
  for (const rel of left) if (!missing[rel]) lines.push('  ' + rel + ' (번역표 밖의 한글)');
  console.log(lines.slice(0, 200).join('\n'));
  // 번역표에 없어도 _replace 로 바꿔 한글이 남지 않았다면 멈추지 않습니다(실제로 남은 한글만 기준).
  if (STRICT && left.length) {
    console.error('\n[locales] /en 에 한글이 남아 배포를 멈춥니다. node scripts/i18n/extract.js 로 빈 칸을 만든 뒤 i18n/en/*.json 을 채워 주세요.');
    process.exit(1);
  }
}

/* ---------- 5) 영어판을 닫아 둔 동안: 만들고 점검까지 한 /en 을 배포 묶음에서 뺍니다(주소로 들어오면 404 가 /kr 로 보냄) ---------- */
if (!EN_PUBLIC && process.env.DS_KEEP_EN !== '1') {   /* DS_KEEP_EN=1: everwalk.app 만들기(영어 전용)가 영어 묶음을 가져다 씀 */ fs.rmSync(EN, { recursive: true, force: true }); console.log('[locales] 영어판은 닫혀 있어 배포 묶음에서 뺐습니다(번역·점검은 그대로).'); }
