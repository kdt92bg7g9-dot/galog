/* 서비스별 소개 영상(무음 약 1분) 제작 — 장면 소스: intro-media/src/svc.html + svc-data.js (가상 예시 데이터)
   사용: node scripts/build-intro-videos.js [asset pet cv workout envelope business]   (인자 없으면 전부)
   준비: playwright(chromium)·ffmpeg 필요. 결과: intro-media/svc/<key>.mp4 + <key>.jpg(포스터) + manifest.json(기능 목록 해시)
   기능이 바뀌면 svc-data.js 를 고친 뒤 해당 서비스만 다시 만들고, 이 스크립트가 manifest 의 해시를 갱신합니다. */
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'intro-media', 'svc');
const KEYS = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'];
function featuresHash(key) {
  const src = fs.readFileSync(path.join(ROOT, 'global-nav.js'), 'utf8');
  const m = src.match(/window\.DS_SERVICES = \[[\s\S]*?\n\];/); const ctx = { window: {} };
  vm.runInNewContext(m[0], ctx);
  const sv = ctx.window.DS_SERVICES.find(x => x.key === key);
  return crypto.createHash('sha1').update(JSON.stringify([sv.overview, sv.purpose, sv.features])).digest('hex').slice(0, 12);
}
module.exports = { featuresHash, KEYS };
if (require.main === module) (async () => {
  const { chromium } = require('playwright');
  const want = process.argv.slice(2).length ? process.argv.slice(2) : KEYS;
  fs.mkdirSync(OUT, { recursive: true });
  const mf = fs.existsSync(path.join(OUT, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8')) : {};
  const FPS = 24, b = await chromium.launch();
  for (const key of want) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(ROOT, 'intro-media/src/svc.html') + '?s=' + key); await p.waitForTimeout(500);
    const total = await p.evaluate(() => TOTAL), n = Math.round(total * FPS);
    const fd = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ivf-' + key + '-'));
    for (let i = 0; i < n; i++) { await p.evaluate(t => render(t), i / FPS); await p.screenshot({ path: path.join(fd, 'f' + String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 90 }); }
    if (errs.length) throw new Error(key + ': ' + errs.join('|'));
    cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(fd, 'f%05d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-vf', 'scale=1280:720', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(OUT, key + '.mp4')]);
    await p.evaluate(() => render(14)); await p.screenshot({ path: path.join(OUT, key + '.jpg'), type: 'jpeg', quality: 82, scale: 'css' });
    mf[key] = { featuresHash: featuresHash(key), seconds: Math.round(total * 10) / 10, built: new Date().toISOString().slice(0, 10) };
    fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(mf, null, 1) + '\n');
    fs.rmSync(fd, { recursive: true, force: true }); await ctx.close(); console.log('done', key, total + 's');
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
