# DATASMITH — 작업 전에 반드시 읽기

대표는 개발자가 아니다. 설명은 아주 쉬운 말로, 짧고 일목요연하게. 이 파일과 아래 문서는 대표가 다시 말하지 않아도 매번 지킨다.

1. **OPERATING_RULES.md** 전체 (특히 16 이질감 없는 하나의 DATASMITH, 17 법적 문제 먼저 알리기).
2. **docs/VOCABULARY.md** — 어휘 사전. 화면 글을 바꾸면 `node scripts/check-vocab.js` 통과 필수(배포에서도 자동 점검).
3. **docs/VOICE-GUIDE.md** — 말투(해요체, 느낌표·이모지 없음, Pet 만 다정한 말투).

매 업데이트 체크리스트
- **이용자 데이터는 절대 바꾸거나 지우지 않는다**(OPERATING_RULES 18). 저장은 이용자가 그 칸을 직접 바꿨을 때만.
- 같은 5개 탭(대시보드·입력·관리·보고서·설정), 같은 모양, 다른 것은 포인트 색뿐.
- 긴 설명 대신 그림·단계·「자세히」(datasmith-help.js).
- 개인정보 처리방침·이용약관·brand.html·DS_SERVICES(global-nav.js)·service-tour.js 를 같은 말로 함께 갱신.
- 대표 요청이라도 법적으로 문제가 될 수 있으면 반영 전에 먼저 알리고 대안 제시.
- `node scripts/check-*.js` 와 `node scripts/security-scan.js` 실행.
- 답변마다: 미뤄 둔 일과 서버·GitHub 에서 발견한 불안정 요소를 쉬운 말로 다시 알려 준다.
- SQL 안내: 파일 링크 + Supabase SQL 편집기 링크 + 순서·필수/선택·되돌리기.
