# 사이트 상태 점검 (외부 서비스 방식) — 설정 순서

> 목적: 사이트나 데이터 서버가 멈추면 이용자 문의보다 먼저 이메일로 알게 하기. GitHub Actions 시간(비공개 전환 시 한도)을 쓰지 않도록 GitHub 밖의 무료 점검 서비스를 씁니다.

## 만들 점검 3개 (UptimeRobot 무료 플랜 기준 · 5분 간격)
| 이름 | 종류 | 주소 | 정상 조건 |
|---|---|---|---|
| DATASMITH 홈 | HTTP(s) | `https://datasmith.co.kr/` | 응답 200 |
| DATASMITH 로그인 화면 | Keyword | `https://datasmith.co.kr/login.html` | 화면에 「로그인」 문구가 있음 |
| 데이터 서버 | Keyword(또는 HTTP 방식을 GET 으로) | `https://rnyfvhttbqkuaixotloc.supabase.co/auth/v1/health?apikey=<공개 키>` | 화면에 `GoTrue` 문구가 있음 |

- 공개 키 = 사이트 코드에 이미 들어 있는 `sb_publishable_…` 키(비밀 아님). 마지막 점검이 실패하면(키를 주소로 받지 않는 경우) 이 점검은 빼고 앞의 두 개만 쓰세요.
- 주의(2026-11-09 확인): 이 주소를 일반 HTTP(s) 점검(HEAD 방식)으로 하면 **405 Method Not Allowed** 가 나옵니다. GET 방식으로 확인하는 Keyword 종류를 쓰거나, HTTP 점검의 방식을 GET 으로 바꾸세요.
- 알림: 대표님 이메일(+ 가능하면 휴대폰 앱 푸시) 연결. 「2번 연속 실패 시 알림」으로 설정하면 일시적 끊김에 덜 놀랍니다.

## 설정 단계
1. uptimerobot.com 가입(무료) → 「Add New Monitor」.
2. 위 표의 3개를 하나씩 추가, 간격 5분.
3. Alert Contacts 에 이메일 추가(및 앱 알림).
4. 시험: 점검 이름에 `Pause` 가 아니라, 점검 주소를 일부러 틀리게 한 임시 점검을 하나 만들어 알림이 오는지 확인 후 삭제.
5. 완료되면 알려 주세요 → GitHub 의 「Uptime check」 예약 실행을 끕니다(수동 실행은 남겨 둠).

## 오류가 나면 (알림을 받았을 때)
1. 홈페이지 점검만 실패: GitHub Pages / 도메인(DNS) 문제 → GitHub 상태(githubstatus.com), 최근 배포 확인.
2. 데이터 서버 점검만 실패: Supabase 상태(status.supabase.com), 프로젝트가 일시중지(무료 플랜)·한도 초과인지 대시보드 확인.
3. 둘 다 실패: 이용자 영향 큼 → 이용자 안내(공지) 후 `docs/INCIDENT-RESPONSE.md` 에 따라 기록.
