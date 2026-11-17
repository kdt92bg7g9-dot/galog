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

## 계획서(Project)를 일곱 번째 서비스로 — 12/16 에 함께 켬 (2026-11-17 대표 지시)
대표: 「계획서도 엄연한 서비스 — 무료 체험에는 다른 서비스처럼 포함, 나머지는 선택에 따라」. 지금 약관(11/21 판)은 「플랜을 이용하는 동안 함께」라서, 운영 전환은 12/16 판 시행과 같이 한다(그 전에 바꾸면 새로 가입하는 사람에게 약관보다 불리).
- 준비 끝(v3.53.108): sql/1196(서비스 목록에 project · 권한 표 점검 · 이용 중인 계정에 같은 기간 권한 · ds_proj_allowed) — 스테이징 적용·확인. 화면은 서버 목록에 project 가 있으면 새 방식, 없으면 예전 방식으로 스스로 바뀜(project/app.js · service-intro.js · datasmith-os.js · membership-ui.js PJ_SVC).
- 12/16 당일 할 일: ① 운영 sql/1196(대표 「실행해」) ② welcome.html 플랜 카드 막대를 일곱 칸(고르는 여섯 + Business)으로, 「맨 끝 푸른 막대는 계획서」 범례와 계획서 안내 두 줄(628·738행 근처) 새 문구로 ③ global-nav.js 계획서 accessNote ④ 최고관리자 권한 설정에 계획서가 나오는지 확인(admin-members.html).
- 12/16 판 약관(upcoming)에는 반영함: 정의·제6조·바뀐 점 요약.
- (2026-11-17) welcome.html 의 플랜 카드 영역(#plans)은 대표 지시로 숨겨 둠(hidden). 12/16 에 다시 열지, 새 모양으로 바꿀지 대표에게 확인.
- (2026-11-17) 가입 화면의 「이용 코드가 있으신가요? 플랜 고르기」도 대표 지시로 숨김(login.html su-havecode → su-bizask 메신저 문의). **쓰는 만큼 내는 방식(Pay-As-You-Go) 안내가 홈페이지에 올라올 때 그 기준으로** welcome 플랜 카드와 가입 화면 플랜 고르기를 함께 다시 넣는다.
