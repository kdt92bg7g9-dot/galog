# 2026-12-16 플랜 개편 전환 순서 (내부)

공지: 2026-11-16 (v3.53.44, 약관·처리방침 미리 보기 + 홈 공지 sql/1185). 시행: 2026-12-16 00:00 KST.

## 시행 전(12/15까지) 준비 — 운영 main 에 「날짜가 되면 켜지는」 형태로
1. 스테이징 v3.54.0(ds-stg 0d4872f)의 화면 변경을 운영에 옮김: membership-ui(시작 방법 2가지·코드 확인 → 개수만큼 고르기), login(가입 1단계), account(이용 중인 서비스·서비스 고르기), datasmith-trial-end, service-gate·service-intro·datasmith-os·global-nav(등급 이름 → 7일 체험/고른 서비스/모든 서비스), welcome(필요한 것만 골라 쓰기), 관리자(코드 개수·자동 발급 개수).
   - **다이어리 관련 삭제는 옮기지 않음**(대표 결정 2026-11-16).
   - 계획서(Project)는 모든 회원 — 그대로 유지.
   - 영어 번역을 같은 커밋에(한국어·영어 늘 같이).
2. sql/1180-plan-as-you-go.sql 을 운영 번호(1186 이후)로 다시 매기고 운영 함수와 차이 확인. 스테이징에서 다시 시험(스테이징 맞추기 보류 중이면 대표에게 한 줄 알림).

## 12/16 당일
1. policies/terms.html·privacy.html → policies/archive/terms-2026-11-21.html·privacy-2026-11-21.html 로 보관(맨 위 「이전 판」 표시).
2. policies/upcoming/*-2026-12-16.html → policies/terms.html·privacy.html (「미리 알려 드리는 새 판」 상자 지우고, 이력의 「시행 예정」 → 「현재 판」, 11/21판 링크 → archive).
3. datasmith-consent.js VER · login CONSENT_VER → 2026-12-16 (다시 동의).
4. 운영 SQL(1180 다시 매긴 것) — 대표 「실행해」 뒤.
5. sql/1185 공지 내리기(rollback 파일), UPDATES(한·영).

## 대표 정정(2026-11-16 20:50)
- **7일 무료 체험에 Business 를 넣지 않는다.** 체험은 지금처럼 Business 제외 모든 서비스. 스테이징 1180 의 「체험·모든 서비스에 Business 포함」 부분은 옮기지 않는다(Business 는 이용 코드로만).
- **Business 는 지금처럼 Business 전용 코드로만 열린다**(대표 2026-11-16 20:54). 「서비스 개수 코드로 Business 고르기」는 옮기지 않는다. 스테이징 1180 의 Business counted=true·has_service_access(master=모든 서비스에 Business) 부분도 빼고 옮긴다.
