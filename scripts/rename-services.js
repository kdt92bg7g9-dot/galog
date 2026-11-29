#!/usr/bin/env node
/* 서비스 주소 이름 바꾸기 (2026-11-19 대표 지시): /pet/ → /care/pet/ , /baby/ → /care/baby/
 *  · 장부는 2026-11-20 대표 지시로 저장소 폴더 자체를 ledger 로 바꿨습니다(이 도구에서 뺌 — 옛 /semteo/ 주소는 맨 위 404 가 /kr/ledger/ 로 보냄).
 *  · 저장소 원본 폴더(pet · baby)와 코드 속 '/pet/' · '/baby/' 는 그대로 둡니다 — Everwalk 만들기 · 번역표 · 점검 도구,
 *    그리고 화면 코드 수십 곳이 이 이름으로 「지금 어느 서비스인지」를 알아봅니다.
 *  · 올릴 폴더(_site)에서만 아래를 합니다.
 *    ① 폴더 이름 바꾸기(kr/pet → kr/care/pet, kr/baby → kr/care/baby)
 *    ② 파일을 불러오는 주소 · 링크(/kr/pet/… )를 새 이름으로
 *    ③ 화면 코드가 주소를 읽을 때는 옛 이름으로 보이게(작은 머리 코드 __dsp), 주소 칸을 고쳐 쓸 때는 새 이름으로
 *    ④ 옛 주소에는 새 주소로 보내는 한 장(즐겨찾기 · 홈 화면 아이콘 · 지난 알림 링크가 계속 열리게)
 *    코드가 '/pet/' 로 이동하면 맨 위 404 화면이 곧바로 /kr/care/ 로 보냅니다(scripts/i18n 의 root-404.html).
 *  · build-locales.js 다음, 압축 전에:  node scripts/rename-services.js _site
 *  · 되돌리기: pages.yml 에서 이 단계를 지우고 root-404.html 의 REN 을 비우면 예전 주소 그대로 올라갑니다. */
'use strict';
const fs = require('fs'), path = require('path');
const SITE = path.resolve(process.argv[2] || '_site');
const MAP = { pet: 'care/pet', baby: 'care/baby', senior: 'care/senior', ledger: 'home' };   /* 2026-11-28 대표 「ledger 말고 home 이라고」: 살림(오늘) 화면 주소 /kr/ledger/ → /kr/home/ (저장소 폴더 · 코드 속 '/ledger/' 는 그대로) */   /* 2026-11-27: 돌봄 세 번째 갈래 시니어 */
   /* 2026-11-20 대표 지시: 돌봄 아래에 반려동물 · 육아 — /kr/care/pet · /kr/care/baby, /kr/care/ 는 고르는 화면(care/index.html) */
const OLD = Object.keys(MAP).join('|'), NEW = Object.keys(MAP).map(k => MAP[k].replace(/\//g, '\\/')).join('|');
const TEXT = /\.(html?|js|mjs|css|json|webmanifest|xml|txt|md|svg)$/i;
const LANG_RE = new RegExp('/(kr|en)/(' + OLD + ')(?![\\w\\-.])', 'g');
const SHIM = '<script>(function(){var M=' + JSON.stringify(Object.fromEntries(Object.entries(MAP).map(([a, b]) => [b, a]))) + ',R=' + JSON.stringify(MAP) + ';'
  + 'self.__dsp=function(){return location.pathname.replace(/^(\\/(?:kr|en))?\\/(' + NEW + ')(?=\\/|$)/,function(m,l,n){return(l||"")+"/"+M[n]})};'
  + 'function f(u){return typeof u==="string"?u.replace(/^(\\/(?:kr|en))?\\/(' + OLD + ')(?=[\\/?#]|$)/,function(m,l,n){return(l||"")+"/"+R[n]}):u}'
  + '["pushState","replaceState"].forEach(function(k){var o=history[k];if(!o)return;history[k]=function(a,b,u){return arguments.length>2?o.call(history,a,b,f(u)):o.call(history,a,b)}});'
  /* 화면 코드가 만든 링크(/pet/ · /baby/)를 누르면 옛 주소 · 404 를 거치지 않고 새 주소(/kr/care/pet/ …)로 곧바로 갑니다 */
  + 'document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;if(!a)return;var h=a.getAttribute("href");if(!/^\\/(?:(?:kr|en)\\/)?(' + OLD + ')(?=[\\/?#]|$)/.test(h))return;var g=(location.pathname.match(/^\\/(kr|en)(?=\\/)/)||[0,"kr"])[1],n=f(/^\\/(kr|en)\\//.test(h)?h:"/"+g+h);a.setAttribute("href",n)},true)})();</script>';
const READ = '(self.__dsp?__dsp():location.pathname)';
function walk(d, out) { out = out || []; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f, out); else out.push(f); } return out; }
if (!fs.existsSync(SITE)) { console.error('[rename] 폴더가 없습니다: ' + SITE); process.exit(1); }

/* ① 폴더 이름 바꾸기 — 옛 폴더에 있던 화면(html) 목록을 먼저 적어 둡니다 */
const stubs = [];
for (const lang of ['kr', 'en']) for (const o of Object.keys(MAP)) {
  const from = path.join(SITE, lang, o), to = path.join(SITE, lang, MAP[o]);
  if (!fs.existsSync(from)) continue;
  if (fs.existsSync(to)) { console.error('[rename] 새 이름 폴더가 이미 있습니다: ' + to); process.exit(1); }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  for (const f of walk(from)) if (/\.html?$/i.test(f)) stubs.push([lang, o, path.relative(from, f).split(path.sep).join('/')]);
  fs.renameSync(from, to);
}
if (!stubs.length) { console.error('[rename] 바꿀 폴더를 찾지 못했습니다'); process.exit(1); }

/* ② ③ 글 파일 고치기 */
let links = 0, reads = 0, shims = 0, noHead = [];
for (const f of walk(SITE)) {
  if (!TEXT.test(f)) continue;
  const rel = path.relative(SITE, f).split(path.sep).join('/');
  if (rel === 'sw.js' || rel === '404.html') continue;
  const inLang = /^(kr|en)\//.test(rel), sub = rel.replace(/^(kr|en)\//, '');
  const own = inLang && !/^asset\//.test(sub) && !/(^|\/)(vendor|tesseract)\//.test(sub) && !/\.min\./.test(sub);
  const before = fs.readFileSync(f, 'utf8'); let s = before;
  s = s.replace(LANG_RE, (m, l, n) => { links++; return '/' + l + '/' + MAP[n]; });
  if (/\.webmanifest$/i.test(f)) s = s.replace(new RegExp('"/(' + OLD + ')/', 'g'), (m, n) => { links++; return '"/' + MAP[n] + '/'; });
  if (own && /\.(html?|js|mjs)$/i.test(f)) s = s.replace(/\blocation\.pathname\b(?!\s*=[^=])/g, (m, i, all) => { if (all[i - 1] === '.') return m; reads++; return READ; });
  if (inLang && /\.html?$/i.test(f)) {
    const t = s.replace(/<head(\s[^>]*)?>/i, m => m + SHIM);
    if (t === s) noHead.push(rel); else { s = t; shims++; }
  }
  if (s !== before) fs.writeFileSync(f, s);
}
/* ④ 옛 주소 → 새 주소로 보내는 한 장 */
for (const [lang, o, rel] of stubs) {
  const dest = '/' + lang + '/' + MAP[o] + '/' + rel.replace(/(^|\/)index\.html?$/i, '$1');
  const f = path.join(SITE, lang, o, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, '<!doctype html><html lang="' + (lang === 'en' ? 'en' : 'ko') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>DATASMITH</title>'
    + '<script>location.replace(' + JSON.stringify(dest) + '+location.search+location.hash)</script><noscript><meta http-equiv="refresh" content="0;url=' + dest + '"></noscript></head>'
    + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#F4F3EF;color:#1A1A1D;font-family:system-ui,sans-serif"><p><a href="' + dest + '" style="color:inherit">' + (lang === 'en' ? 'This page has moved. Continue' : '주소가 바뀌었습니다. 새 주소로 가기') + '</a></p></body></html>');
}
/* 확인: 새 폴더 안에 옛 폴더를 가리키는 파일 주소가 남지 않았는지, 맨 위 404 가 새 이름을 아는지 */
let left = 0;
for (const f of walk(SITE)) { if (!TEXT.test(f)) continue; const rel = path.relative(SITE, f).split(path.sep).join('/'); if (rel === 'sw.js' || rel === '404.html' || stubs.some(x => rel === x[0] + '/' + x[1] + '/' + x[2])) continue; LANG_RE.lastIndex = 0; if (LANG_RE.test(fs.readFileSync(f, 'utf8'))) { left++; console.error('  남음: ' + rel); } }
const r404 = fs.readFileSync(path.join(SITE, '404.html'), 'utf8');
const ok404 = Object.keys(MAP).every(k => r404.indexOf(k + ": '" + MAP[k] + "'") >= 0 || r404.indexOf(k + ':"' + MAP[k] + '"') >= 0);
console.log('[rename] 링크 · 파일 주소 ' + links + '곳 · 주소 읽는 코드 ' + reads + '곳 · 머리 코드 ' + shims + '장(머리 없는 화면 ' + noHead.length + '장) · 옛 주소에서 보내는 화면 ' + stubs.length + '장 · 옛 주소 남은 파일 ' + left + '개 · 맨 위 404 ' + (ok404 ? '준비됨' : '준비 안 됨'));
if (noHead.length) console.log('  머리 없는 화면: ' + noHead.slice(0, 12).join(', '));
/* ⑤ 없는 주소로 떨어지지 않게(2026-11-29 — 안드로이드 앱): 화면 코드는 '/login.html' · '/ledger/' · '/account.html' 처럼 /kr 없는 주소로도 옮기는데,
   지금까지는 서버의 「없는 주소(404)」 화면이 받아 /kr/… 로 보냈습니다. 안드로이드 앱(Capacitor)은 첫 화면 주소가 404 로 오면 그 화면을 보여 주지 않고
   「인터넷에 연결되어 있지 않습니다」 화면으로 바꿔 버립니다(아이폰 · 웹은 그대로 넘어감). 그래서 그 주소들에 같은 길잡이 화면을 실제 파일로 둡니다(정상 응답). */
let guides = 0;
const putGuide = rel => { const f = path.join(SITE, rel); if (fs.existsSync(f)) return; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, r404); guides++; };
for (const f of walk(path.join(SITE, 'kr'))) { if (!/\.html?$/i.test(f)) continue; const rel = path.relative(path.join(SITE, 'kr'), f).split(path.sep).join('/'); if (rel === '404.html') continue; putGuide(rel); }
for (const n of Object.keys(MAP).concat(['semteo', 'asset', 'business', 'envelope', 'project'])) { putGuide(n + '/index.html'); putGuide('kr/' + n + '/index.html'); }
putGuide('en/index.html');   /* 영어판은 닫혀 있음 — /en/ 으로 오면 같은 한국어 화면으로 */
console.log('[rename] /kr 없는 주소 길잡이 ' + guides + '장');
if (!guides) process.exit(1);
/* ⑥ 검수(2026-11-29 대표 「없는 주소가 남아 있으면 안 된다」): 화면 · 코드에 적힌 「옮겨 갈 주소」가 모두 실제 파일로 있는지 봅니다. 하나라도 없으면 배포를 멈춥니다. */
const GO_RE = /(?:\blocation\.href\s*=\s*|\blocation\s*=\s*|\blocation\.(?:replace|assign)\(\s*|\bwindow\.open\(\s*|\blocation\.origin\s*\+\s*|\s(?:href|action|formaction)=)(["'`])(\/[^"'`?#\s<>{}$\\]*)/g;
const hasPage = u => { let f = path.join(SITE, decodeURIComponent(u)); try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); return fs.existsSync(f); } catch (e) { return false; } };
const lost = {}; let goN = 0;
for (const f of walk(path.join(SITE, 'kr'))) {
  if (!/\.(html?|js|mjs)$/i.test(f) || /(^|[\\/])(vendor|tesseract)[\\/]|\.min\./.test(f)) continue;
  const s = fs.readFileSync(f, 'utf8'); let m; GO_RE.lastIndex = 0;
  while ((m = GO_RE.exec(s))) { const u = m[2]; if (u.startsWith('//')) continue; goN++; if (!hasPage(u)) (lost[u] = lost[u] || []).push(path.relative(SITE, f)); }
}
const lostKeys = Object.keys(lost);
console.log('[rename] 옮겨 갈 주소 ' + goN + '곳 검수 · 없는 주소 ' + lostKeys.length + '가지');
for (const u of lostKeys.slice(0, 30)) console.log('  없는 주소 ' + u + ' ← ' + lost[u].slice(0, 3).join(', '));
if (lostKeys.length) process.exit(1);
if (left || !ok404) process.exit(1);
