/* 인스타그램용 세로 영상(1080×1920, 무음) 제작 — 장면: intro-media/src/reel.html + reel-data.js + svc-data.js (가상 예시 데이터)
   사용: node scripts/build-reels.js <결과 폴더> [asset pet … brand]   (서비스마다 하이라이트 1개 + 기능별 5개, brand 는 여섯 서비스 한 번에)
   결과물은 용량이 커서 저장소에 넣지 않습니다(대표에게 파일로 전달). */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), OUT = path.resolve(process.argv[2] || 'reels');
const ALL = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business', 'brand'];
(async () => {
  const { chromium } = require('playwright');
  const want = process.argv.slice(3).length ? process.argv.slice(3) : ALL;
  fs.mkdirSync(OUT, { recursive: true });
  const FPS = 30, b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  /* `new` 를 주면 「새 기능·다른 점」 묶음(서비스마다 한 편, reel-data.js 의 REEL_NEW)만 만듭니다 */
  const V3 = want.indexOf('v3') >= 0;   /* `v3`: 서비스별 「소개 + 최근 업데이트」 한 편 + 표지(REEL_V3) */
  const UPD = want.indexOf('upd') >= 0;   /* `upd`: 서비스별 「업데이트」 한 편(REEL_UPD) */
  const V3BRAND = V3 && want.indexOf('brand') >= 0;   /* `v3 brand`: DATASMITH 전체 한 편만 */
  const PICK = want.filter(k => ALL.slice(0, 6).indexOf(k) >= 0);   /* `v3 pet cv` 처럼 서비스를 적으면 그것만 */
  const NEWSET = want.indexOf('new') >= 0 || UPD || V3; if (NEWSET) { want.length = 0; (V3BRAND ? ['brand'] : PICK.length ? PICK : ALL.slice(0, 6)).forEach(k => want.push(k)); }
  for (const key of want) {
    const kinds = (key === 'brand' && !V3) || key === 'today' ? ['all'] : NEWSET ? ['hl'] : ['hl', '0', '1', '2', '3', '4'];
    for (const k of kinds) {
      const no = ALL.indexOf(key) + 1, name = key === 'today' ? '0_DATASMITH_오늘의_업데이트' : key === 'brand' ? (V3 ? '0_DATASMITH_릴스' : '0_DATASMITH_전체') : no + '_' + key + '_' + (V3 ? '릴스' : UPD ? '업데이트' : NEWSET ? '새기능' : k === 'hl' ? '0_하이라이트' : (+k + 1) + '_기능');
      await p.goto('file://' + path.join(ROOT, 'intro-media/src/reel.html') + '?s=' + key + '&k=' + k + (V3 ? '&set=v3' : UPD ? '&set=upd' : NEWSET ? '&set=new&len=30' : '')); await p.waitForTimeout(400);
      const total = await p.evaluate(() => TOTAL), n = Math.round(total * FPS);
      const fd = fs.mkdtempSync(path.join(require('os').tmpdir(), 'reel-'));
      for (let i = 0; i < n; i++) { await p.evaluate(t => render(t), i / FPS); await p.screenshot({ path: path.join(fd, 'f' + String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 }); }
      if (errs.length) throw new Error(name + ': ' + errs.join('|'));
      cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(fd, 'f%05d.jpg'), '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-shortest', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', path.join(OUT, name + '.mp4')]);
      fs.rmSync(fd, { recursive: true, force: true }); console.log('done', name, total.toFixed(1) + 's');
      if (V3) { await p.goto('file://' + path.join(ROOT, 'intro-media/src/reel.html') + '?s=' + key + '&k=hl&set=v3&cover=1'); await p.waitForTimeout(400); await p.evaluate(() => render(0)); await p.screenshot({ path: path.join(OUT, name + '_표지.png') }); }
    }
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
