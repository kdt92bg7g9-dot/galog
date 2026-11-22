#!/usr/bin/env node
/* 장부 화면 코드 나누기(2026-11-23 대표 「장부 코드 이제 나눠줘」)
   원본은 ledger/parts/*.js(덩어리마다 한 파일), 화면이 불러오는 ledger/app.js 는 이 도구가 이어 붙여 만든 파일입니다.
   · 덩어리를 고쳤으면:            node scripts/build-ledger.js          (parts → app.js)
   · app.js 를 직접 고쳐 버렸으면: node scripts/build-ledger.js --from-app (app.js → parts, 같은 자리에서 다시 나눔)
   · 배포 전 점검:                 node scripts/build-ledger.js --check   (둘이 다르면 멈춤)
   나누는 자리는 아래 CUT 의 머리글(그 줄부터 새 덩어리). 이어 붙이면 글자 하나까지 원래와 같습니다. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), APP = path.join(ROOT, 'ledger', 'app.js'), DIR = path.join(ROOT, 'ledger', 'parts');
const CUT = [
  ['00-head', null],
  ['01-load', '  /* ---------- 상태 ---------- */'],
  ['02-calc', '  /* ---------- 자산 · 고정비 '],
  ['03-common', '  /* ---------- 공간 그림 · 색 '],
  ['04-view', '  /* ---------- 화면 ---------- */'],
  ['05-split', '  /* ---------- 나눠 갚기 · 나눠 받기'],
  ['06-goal', '  /* ---------- 목표('],
  ['07-manage', '  /* ---------- 관리 ('],
  ['08-history', '  /* ---------- 금액 내역'],
  ['09-save', '  /* ---------- 수정 · 삭제 저장 ---------- */'],
  ['10-detail', '  /* ---------- 자산 하나 자세히'],
  ['11-sheet', '  /* ---------- 창 ---------- */'],
  ['12-card', '  /* ---------- 카드 할부('],
  ['13-pay', '  /* ---------- 결제 수단('],
  ['14-bulk', '  /* ---------- AI로 한꺼번에 넣기('],
  ['15-oneline', '  /* ---------- 한 줄 기록('],
  ['16-add', '  /* ---------- 저장 (새 기록만 더함) ---------- */'],
  ['17-click', '  /* ---------- 내 계정 ---------- */']
];
function split(src) {
  const at = [0]; let from = 0;
  for (let i = 1; i < CUT.length; i++) { const k = src.indexOf('\n' + CUT[i][1], from); if (k < 0) throw new Error('나누는 자리를 찾지 못했습니다: ' + CUT[i][1].trim()); at.push(k + 1); from = k + 1; }
  at.push(src.length);
  return CUT.map((c, i) => [c[0], src.slice(at[i], at[i + 1])]);
}
function join() { const f = fs.readdirSync(DIR).filter(n => /^\d\d-.*\.js$/.test(n)).sort(); if (f.length !== CUT.length) throw new Error('ledger/parts 파일 수가 맞지 않습니다(' + f.length + '/' + CUT.length + ')'); return f.map(n => fs.readFileSync(path.join(DIR, n), 'utf8')).join(''); }
const mode = process.argv[2] || '';
if (mode === '--from-app') {
  const P = split(fs.readFileSync(APP, 'utf8'));
  fs.readdirSync(DIR).filter(n => /^\d\d-.*\.js$/.test(n)).forEach(n => fs.unlinkSync(path.join(DIR, n)));
  P.forEach(([n, t]) => fs.writeFileSync(path.join(DIR, n + '.js'), t));
  console.log('[ledger] app.js → parts ' + P.length + '개로 나눴습니다');
} else if (mode === '--check') {
  const a = fs.readFileSync(APP, 'utf8'), b = join();
  if (a !== b) { console.error('✗ ledger/app.js 와 ledger/parts 가 다릅니다.\n  · ledger/parts 를 고쳤으면: node scripts/build-ledger.js\n  · ledger/app.js 를 직접 고쳤으면: node scripts/build-ledger.js --from-app\n  그다음 다시 올리시길 바랍니다. (앞으로는 ledger/parts 를 고칩니다)'); process.exit(1); }
  console.log('✓ 장부 코드 나누기: app.js = parts ' + CUT.length + '개');
} else {
  fs.writeFileSync(APP, join()); console.log('[ledger] parts → app.js 를 만들었습니다');
}
