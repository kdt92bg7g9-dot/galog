#!/usr/bin/env node
/* 입력 보호 직접 시험 — 내 서비스의 방어가 어떻게 반응하는지 눈으로 확인 (읽기만 함, 서버·데이터 접근 없음)
   사용: node scripts/try-guard.js            → 대표 예시 모음을 한 번에 시험
         node scripts/try-guard.js "문장"      → 문장 하나를 시험(여러 개 가능) */
const g = require('../datasmith-guard.js');
const samples = [
  ['웹페이지 조작(스크립트)', '<script>alert(1)</script>'],
  ['웹페이지 조작(이미지 속성)', '<img src=x onerror=alert(1)>'],
  ['웹페이지 조작(링크)', '[클릭](javascript:alert(1))'],
  ['데이터베이스 공격(항상 참)', "' OR '1'='1"],
  ['데이터베이스 공격(삭제 구문)', '1; DROP TABLE users'],
  ['데이터베이스 공격(합치기)', 'union select password from users'],
  ['일상 문장(통과해야 함)', '코드는 DS-1234로 받았어요'],
  ['일상 문장(통과해야 함)', 'select 버튼을 눌러요'],
  ['일상 문장(통과해야 함)', '고양이 새끼 사진 올려요'],
  ['욕설(차단해야 함)', '이 병신아'],
];
const args = process.argv.slice(2);
const list = args.length ? args.map(t => ['직접 입력', t]) : samples;
list.forEach(([name, t]) => {
  const code = g.hasCode(t), bad = g.hasBad(t);
  const res = code ? '막힘 (공격용 코드)' : bad ? '막힘 (욕설·비방)' : '통과';
  console.log(res.padEnd(18), '|', name.padEnd(26), '|', t);
});
