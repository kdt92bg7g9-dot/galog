# 서비스별 트래픽 분석 (v3.3.63, sql/1061)

- 위치: ADMIN CONSOLE ▸ 「트래픽 분석」(`/admin-traffic.html`, 최고관리자 전용).
- 수집: `ds-traffic.js`(global-nav 에서 로드)가 화면이 열릴 때 `ds_traffic_hit` 호출 → 시간 단위 합산표 `ds_traffic_hourly`(서비스·화면 주소·기기 종류·로그인 여부별 열림/방문 수).
- 저장하지 않는 것: 계정·이메일·IP·쿠키·기기 식별값. 방문 = 같은 탭 첫 열림(sessionStorage 표시, 서버 전송 안 함).
- 세지 않는 것: 운영 주소(datasmith.co.kr) 외, 관리자 화면, 봇, 「추적 안 함」 설정.
- 「기록한 이용자」 칸은 기존 `ds_engage_days`(sql/1060)를 서비스별로 센 값(1060 없으면 빈 칸).
- 보관 400일 후 자동 삭제. 개인정보 처리방침 표에 「화면 열람 횟수 집계」 행 추가.
- 한계: SPA 안의 탭 이동은 주소가 같아 한 줄로 합쳐짐. 실시간 접속자 수는 아님.
- 되돌리기: sql/1061-traffic-rollback.sql

## 성장 분석 (v3.3.81 · SQL 1067)
- 새 방문(탭에서 처음 열림)마다 유입 경로(이전 사이트 도메인 또는 `?utm_source=` 값)와 브라우저 종류를 `ds_traffic_visit`에 날짜별 숫자로만 합산해요(전체 주소·IP·계정 없음, 400일 뒤 삭제).
- 홍보 링크에는 `?utm_source=insta_story` 처럼 이름을 붙이면 「성장 분석」에서 그 이름으로 따로 보여요.
- 가입 이후 단계·재방문·무료 7일·알림·오류는 이미 있는 자료(`auth.users`, `livera_entitlements`, `ds_engage_days`, `livera_notifications`, `livera_client_errors`, Pet 상태)를 합산해서만 보여요.

## 계정당 재방문·체류 시간 (SQL 1068)
- 재방문=기간 내 2일 이상 이용(기록일 ds_engage_days + 화면 본 날 ds_dwell_days). 체류=화면 보임+1분 내 조작 시 5초 단위 누적, 하루 합계 초만 저장. 개인별 목록 없음. 보관 180일.
