#!/usr/bin/env node
/* 예약 알림 실행기 — Netlify 예약 함수(netlify/functions)를 GitHub Actions 에서 그대로 실행합니다.
 * 사용: node scripts/run-scheduled.js notify-channels | membership-reminders
 * 환경변수는 GitHub Secrets 에서 주입됩니다. 로직은 기존 함수와 동일(수정 없음). */
const path = require('path');
const name = process.argv[2];
if (!['notify-channels', 'membership-reminders', 'dormancy-sweep', 'pet-nudge'].includes(name)) { console.error('사용법: run-scheduled.js notify-channels|membership-reminders|dormancy-sweep'); process.exit(2); }
const mod = require(path.join(__dirname, '..', 'netlify', 'functions', name + '.js'));
mod.handler().then((r) => {
  console.log(name, r && r.body);
  let b = {}; try { b = JSON.parse(r.body || '{}'); } catch (e) {}
  if (b.error) { console.error('오류:', b.error); process.exit(1); }
  if (b.skipped) { console.error('건너뜀(비밀값 미설정):', b.skipped); process.exit(1); }
}).catch((e) => { console.error(e); process.exit(1); });
