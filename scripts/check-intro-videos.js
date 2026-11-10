/* 서비스 소개 영상이 현재 기능 목록과 맞는지 점검 — 서비스를 추가하거나 기능(DS_SERVICES.features·overview·purpose)을 바꿀 때마다 실행.
   · 영상 파일(intro-media/svc/<key>.mp4·.jpg)이 있는지, manifest 의 기능 해시가 현재와 같은지 확인합니다.
   · 다르면 실패 → intro-media/src/svc-data.js 의 장면을 고치고 `node scripts/build-intro-videos.js <key>` 로 다시 만든 뒤 커밋하세요.
   · 영상에 보이는 변화가 없는 문구 수정이면 `node scripts/check-intro-videos.js --accept <key>` 로 해시만 갱신(확인 후에만). */
const fs = require('fs'), path = require('path');
const { featuresHash } = require('./build-intro-videos.js');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'intro-media', 'svc'), MF = path.join(OUT, 'manifest.json');
const vm = require('vm');
const src = fs.readFileSync(path.join(ROOT, 'global-nav.js'), 'utf8');
const ctx = { window: {} }; vm.runInNewContext(src.match(/window\.DS_SERVICES = \[[\s\S]*?\n\];/)[0], ctx);
const keys = ctx.window.DS_SERVICES.filter(x => x.key !== 'home').map(x => x.key);
const mf = fs.existsSync(MF) ? JSON.parse(fs.readFileSync(MF, 'utf8')) : {};
const acc = process.argv.indexOf('--accept');
if (acc >= 0) { process.argv.slice(acc + 1).forEach(k => { mf[k] = Object.assign(mf[k] || {}, { featuresHash: featuresHash(k) }); }); fs.writeFileSync(MF, JSON.stringify(mf, null, 1) + '\n'); console.log('해시 갱신:', process.argv.slice(acc + 1).join(', ')); process.exit(0); }
const bad = [];
keys.forEach(k => {
  if (!fs.existsSync(path.join(OUT, k + '.mp4')) || !fs.existsSync(path.join(OUT, k + '.jpg'))) bad.push(k + ': 영상 파일이 없어요');
  else if (!mf[k] || mf[k].featuresHash !== featuresHash(k)) bad.push(k + ': 기능 목록이 바뀌었어요 → 영상 장면을 고치고 다시 만들어 주세요');
});
if (bad.length) { console.error('서비스 소개 영상 점검 실패\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('서비스 소개 영상 점검 통과 (' + keys.length + '개)');
