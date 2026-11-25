/* 앱 열기 광고도 맞춤형이 아니게(npa=1) — @capacitor-community/admob 8.4.2 의 앱 열기 광고는 이 값을 받지 않아 설치할 때마다 고칩니다(2026-11-26).
   처리방침 12월 16일판 제9조 「앱 안 광고 — 맞춤형 광고가 아닌 광고로만 요청」과 짝. 찾는 글자가 없으면(판이 바뀜) 설치를 멈춰 조용히 맞춤형으로 나가지 않게 합니다. */
const fs = require('fs'), path = require('path');
const B = path.join(__dirname, 'node_modules/@capacitor-community/admob');
const jobs = [
  ['ios/Sources/AdMobPlugin/AppOpen/AppOpenAdManager.swift',
   'AppOpenAd.load(with: self.adUnitId, request: Request())',
   'AppOpenAd.load(with: self.adUnitId, request: { let r = Request(); let x = Extras(); x.additionalParameters = ["npa": "1"]; r.register(x); return r }())'],
  ['android/src/main/java/com/getcapacitor/community/admob/appopen/AppOpenAdManager.kt',
   'val request = AdRequest.Builder().build()',
   'val request = AdRequest.Builder().addNetworkExtrasBundle(com.google.ads.mediation.admob.AdMobAdapter::class.java, android.os.Bundle().apply { putString("npa", "1") }).build()']
];
if (!fs.existsSync(B)) { console.log('[patch-admob] 광고 모듈 없음 — 건너뜀'); process.exit(0); }
for (const [f, a, b] of jobs) {
  const p = path.join(B, f), s = fs.readFileSync(p, 'utf8');
  if (s.includes(b)) continue;
  if (!s.includes(a)) { console.error('[patch-admob] 고칠 자리를 못 찾음: ' + f); process.exit(1); }
  fs.writeFileSync(p, s.replace(a, b));
}
console.log('[patch-admob] 앱 열기 광고 npa=1 적용');
