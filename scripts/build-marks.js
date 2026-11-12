/* 서비스 마크(「/」 + 그림 기호) 한꺼번에 다시 만들기 — 원본: scripts/marks-data.js
   사용: node scripts/build-marks.js   (playwright·python3 PIL 필요)
   만드는 것: global-nav.js 의 PIC, brand.html·welcome.html 안의 마크, 서비스별 파비콘·앱 아이콘(svg·png·ico), 영상용 intro-media/src/bare-*.svg */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), P = require('./marks-data.js');
const COL = { asset: ['#8FBFE3', '#2B4C7E'], pet: ['#7FD1B9', '#0F4A3F'], cv: ['#C0CE7A', '#5F6E1E'], workout: ['#F0A58F', '#A2452E'], envelope: ['#D79AAE', '#94506A'], business: ['#E8B04B', '#8A5A00'] };
const KEYS = Object.keys(COL), SLASH = 'M28 0 H44 L16 100 H0 Z';
let n = 0;
const pic = (k, fill, id) => { id = id || ('dsm' + k + (++n)); return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#000"/>${P[k].map(l => `<path d="${l[1]}" fill="${l[0] === 'f' ? '#fff' : '#000'}"/>`).join('')}</mask></defs><rect width="100" height="100" fill="${fill}" mask="url(#${id})"/>`; };
/* 둥근 네모 타일(화면 속 마크와 같은 모양) */
function tile(k, size, extra, id) {
  const sc = 172 / 154, ox = (256 - 154 * sc) / 2, oy = (256 - 100 * sc) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${size}" height="${size}" ${extra || 'aria-hidden="true" style="display:block;flex:none"'}><rect width="256" height="256" rx="58" fill="#0A0A0B"/><rect x="3" y="3" width="250" height="250" rx="55" fill="none" stroke="rgba(244,243,239,.22)" stroke-width="6"/><path fill="${COL[k][0]}" transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${sc.toFixed(3)})" d="${SLASH}"/><g transform="translate(${(ox + 54 * sc).toFixed(1)} ${oy.toFixed(1)}) scale(${sc.toFixed(3)})">${pic(k, '#F4F3EF', id)}</g></svg>`;
}
/* 꽉 찬 네모(파비콘·앱 아이콘). frac = 마크가 차지하는 가로 비율 */
function full(k, frac, light) {
  const S = 1024, sc = S * frac / 154, ox = (S - 154 * sc) / 2, oy = (S - 100 * sc) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="${light ? '#F4F3EF' : '#0A0A0B'}"/><path fill="${COL[k][light ? 1 : 0]}" transform="translate(${ox.toFixed(2)} ${oy.toFixed(2)}) scale(${sc.toFixed(4)})" d="${SLASH}"/><g transform="translate(${(ox + 54 * sc).toFixed(2)} ${oy.toFixed(2)}) scale(${sc.toFixed(4)})">${pic(k, light ? '#0A0A0B' : '#F4F3EF', 'm')}</g></svg>`;
}
const bare = k => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 154 100" height="100" width="154"><path fill="${COL[k][0]}" d="${SLASH}"/><g transform="translate(54 0)">${pic(k, '#F4F3EF', 'm')}</g></svg>`;
module.exports = { tile, full, bare, KEYS, COL };
if (require.main === module) (async () => {
  /* 1) global-nav.js */
  let f = path.join(ROOT, 'global-nav.js'), s = fs.readFileSync(f, 'utf8');
  const o = {}; KEYS.forEach(k => o[k] = P[k].map(l => l[0] + l[1]));
  s = s.replace(/\/\*PIC-START\*\/[\s\S]*?\/\*PIC-END\*\//, '/*PIC-START*/var PIC = ' + JSON.stringify(o) + ';/*PIC-END*/'); fs.writeFileSync(f, s);
  /* 2) brand.html — 서비스 목록 마크 그리는 곳 */
  f = path.join(ROOT, 'brand.html'); s = fs.readFileSync(f, 'utf8');
  s = s.replace(/\/\*MARKS-START\*\/[\s\S]*?\/\*MARKS-END\*\//, '/*MARKS-START*/var PIC=' + JSON.stringify(o) + ';/*MARKS-END*/'); fs.writeFileSync(f, s);
  /* 3) welcome.html — 글 안에 박힌 타일(색으로 어느 서비스인지 알아냄) */
  f = path.join(ROOT, 'welcome.html'); s = fs.readFileSync(f, 'utf8'); let c = 0;
  s = s.replace(/<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 256 256" width="(\d+)" height="\d+" aria-hidden="true" style="display:block;flex:none">[\s\S]*?<\/svg>/g, (m, sz) => {
    const k = KEYS.find(k => m.includes('fill="' + COL[k][0] + '"')); if (!k) return m; c++; return tile(k, sz, null, 'wm' + k + sz);
  }); fs.writeFileSync(f, s); console.log('welcome marks', c);
  /* 4) 영상용 바탕 없는 마크 */
  KEYS.forEach(k => fs.writeFileSync(path.join(ROOT, 'intro-media/src/bare-' + k + '.svg'), bare(k) + '\n'));
  /* 5) 아이콘 파일 */
  const DIR = { asset: 'asset', pet: 'pet/assets/img', cv: 'cv/assets/img', workout: 'workout', envelope: 'envelope', business: 'business' };
  const { chromium } = require('playwright'); const b = await chromium.launch(), pg = await (await b.newContext({ deviceScaleFactor: 1 })).newPage();
  const png = async (svg, size, out) => { await pg.setViewportSize({ width: size, height: size }); await pg.setContent(`<body style="margin:0;background:transparent">${svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`)}</body>`); await pg.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }); };
  for (const k of KEYS) {
    const d = path.join(ROOT, DIR[k]), has = x => fs.existsSync(path.join(d, x));
    const isTile = fs.readFileSync(path.join(d, 'favicon.svg'), 'utf8').includes('rx="58"');   /* workout 은 둥근 타일 모양 파비콘 */
    fs.writeFileSync(path.join(d, 'favicon.svg'), (isTile ? tile(k, 256, 'width="256" height="256"', 'm').replace(' width="256" height="256" width="256" height="256"', ' width="256" height="256"') : full(k, 0.7)) + '\n');
    if (has('favicon-light.svg')) fs.writeFileSync(path.join(d, 'favicon-light.svg'), full(k, 0.7, true) + '\n');
    for (const [name, size, frac] of [['favicon-32.png', 32, 0.78], ['favicon-48.png', 48, 0.78], ['icon-192.png', 192, 0.6], ['icon-512.png', 512, 0.6], ['apple-touch-icon.png', 180, 0.6], ['icon-maskable.png', 512, 0.46], ['icon-maskable-512.png', 512, 0.46]]) if (has(name)) await png(full(k, frac), size, path.join(d, name));
    if (has('favicon.ico')) { await png(full(k, 0.78), 256, '/tmp/_ico.png'); cp.execFileSync('python3', ['-c', `from PIL import Image;Image.open('/tmp/_ico.png').save(r'${path.join(d, 'favicon.ico')}',sizes=[(16,16),(32,32),(48,48)])`]); }
    console.log('icons', k);
  }
  /* Asset 은 소스 폴더(public)에도 같은 아이콘을 둡니다 */
  for (const x of fs.readdirSync(path.join(ROOT, 'asset'))) if (/^(favicon|icon-|apple-touch)/.test(x) && fs.existsSync(path.join(ROOT, 'datasmith-asset-src/public', x))) fs.copyFileSync(path.join(ROOT, 'asset', x), path.join(ROOT, 'datasmith-asset-src/public', x));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
