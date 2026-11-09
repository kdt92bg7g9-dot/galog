#!/usr/bin/env node
/* 커뮤니티 입력 보호(datasmith-guard.js) 회귀 검사 — 차단해야 할 말은 막고, 일상어(반려동물 포함)는 통과하는지 확인 */
const g = require('../datasmith-guard.js');
const bad = ['씨발 뭐야', '이 병신아', '시 발 진짜', '개 새 끼', '죽어버려', 'fuck you', '너 지랄하네', 'ㅅㅂ'];
const ok = ['출시발표 일정', '고양이 새끼 사진', '시발점 역', 'Shih Tzu 사료', '죽었어요 무지개다리', '미친듯이 귀여워요', '연병신고', '발톱 깎았어요', '산책 3km 12000원'];
const mask = [['010-1234-5678', '010-****-5678'], ['901231-1234567', '******-*******'], ['abc.def@gmail.com', 'a***@gmail.com'], ['1234 5678 9012 3456', '****-****-****-3456']];
let fail = 0;
bad.forEach(t => { if (!g.hasBad(t)) { fail++; console.error('✗ 못 막음:', t); } });
ok.forEach(t => { if (g.hasBad(t)) { fail++; console.error('✗ 오탐:', t); } });
mask.forEach(([a, b]) => { const r = g.mask(a).text; if (r !== b) { fail++; console.error('✗ 마스킹:', a, '→', r); } });
if (fail) process.exit(1);
console.log('✓ 입력 보호 검사 통과 (차단 ' + bad.length + ' · 통과 ' + ok.length + ' · 마스킹 ' + mask.length + ')');
