> 2026-11-27 대표 「베타테스터 없애자」: `BETA_ON = false` 로 화면 표시만 껐습니다(App Store 출시). 약관 제12조의2 베타 조항은 그대로 — 정식 오픈은 12월 기능이 다 열린 뒤 다음 약관 판에서 따로 정합니다.
> 2026-11-12 갱신: 위쪽 BETA 띠는 없앴고, 지금은 왼쪽 아래 BETA 마크 + 말풍선(datasmith-beta.js)만 있습니다. 로더 주소의 꼬리표는 scripts/stamp-nav.js 가 자동으로 맞춥니다.

# 베타 테스트 표시 걷어내기

현재 운영 사이트는 **베타 테스트 단계**임을 화면에 알립니다. 정식 서비스로 바꿀 때(대표님이 「정식 오픈」이라고 말씀하실 때) 아래대로 한 번에 걷어냅니다.
베타 표시는 전부 `datasmith-beta.js` 한 파일이 만들어서 보여 줍니다. 서버·DB·저장 데이터는 쓰지 않으므로 지워도 사용자 데이터에는 영향이 없습니다.

## 화면에 보이는 것
- 왼쪽 아래 작은 「BETA」 알약 (누르면 「베타 테스트 중이에요」 안내)
- 홈 인사말: 「안녕하세요, [베타테스터] 이름님」
- 내 계정: 「이름: 베타테스터 이름」
- 홈·로그인·환영 화면의 안내 상자 한 줄

## 가장 빠른 방법 (1줄)
`datasmith-beta.js` 맨 위의 `var BETA_ON = true;` 를 `false` 로 바꾸고 배포합니다. 모든 표시가 바로 사라집니다.

## 완전히 걷어내기
1. `grep -rn "BETA-REMOVABLE" .` 로 나오는 줄을 모두 지웁니다. (global-nav.js 1줄, ledger · baby · care index.html 각 1줄, welcome.html·support.html·brand.html·version.html·policies/ 3개 각 1줄)
2. `datasmith-beta.js` 파일을 지웁니다.
3. 이 문서와 `docs/VOICE-GUIDE.md` 외 다른 곳에는 베타 문구가 없습니다. (CHANGELOG 기록은 그대로 둡니다.)
4. `node scripts/stamp-assets.js` 와 검사 스크립트를 돌리고 배포합니다.

## 법적 문서
개인정보 처리방침·이용약관에는 베타 문구를 넣지 않았습니다. 베타 기간 동안 약관에 「베타 서비스 조항」을 넣을지는 대표님이 정하실 일입니다.
