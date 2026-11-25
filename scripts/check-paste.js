#!/usr/bin/env node
/* 결제 · 입금 알림 글 읽기 시험(datasmith-paste.js, 2026-11-25). 글은 모두 꾸민 예시입니다. 실패하면 종료 코드 1. */
'use strict';
const P = require('../datasmith-paste.js');
const Y = new Date().getFullYear();
const C = [
  ['[Web발신]\n가나카드 승인\n홍*동\n12,500원 일시불\n11/24 13:05 새벽분식\n누적 412,000원', [['expense', false, 12500, '11-24', '13:05', '새벽분식', '']]],
  ['가나은행 입금 2,800,000원\n11/25 09:00 다라상사\n잔액 3,100,000원', [['income', false, 2800000, '11-25', '09:00', '다라상사', '']]],
  ['[Web발신] 가나카드 승인취소 32,000원 11/23 19:20 동네마트', [['income', true, 32000, '11-23', '19:20', '동네마트', '승인 취소(환불)']]],
  ['가나카드 승인 홍*동 120,000원 03개월 11/22 15:00 다다전자\n가나카드 승인 홍*동 4,500원 일시불 11/22 16:10 골목카페', [['expense', false, 120000, '11-22', '15:00', '다다전자', '할부 3개월'], ['expense', false, 4500, '11-22', '16:10', '골목카페', '']]],
  ['출금 50,000원 11/21 관리비 잔액 1,000,000원', [['expense', false, 50000, '11-21', '', '관리비', '']]],
  ['안녕하세요 반갑습니다', []]
];
let bad = 0;
C.forEach(([t, want], i) => {
  const got = P.parse(t).map(o => [o.kind, o.refund, o.amt, o.date.slice(5), o.time, o.shop, o.memo]);
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { bad++; console.log('✗ ' + (i + 1) + '\n  받은 값 ' + JSON.stringify(got) + '\n  기대 값 ' + JSON.stringify(want)); }
});
console.log(bad ? '✗ 알림 글 읽기 시험 실패 ' + bad + '건' : '✓ 알림 글 읽기 시험 ' + C.length + '건 통과');
process.exit(bad ? 1 : 0);
