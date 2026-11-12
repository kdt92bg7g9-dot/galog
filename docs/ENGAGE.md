# 사용 목표 · 연속 기록 · 리마인드 (v3.3.41, sql/1060)

## 무엇을 하나
- 서비스마다(Asset·Pet·CV·Workout·Business·Envelope) 왼쪽 아래 칩 「이번 주 n/목표일 · n일 연속」. 누르면 목표 정하기(주 1~7일), 이번 주 기록한 날, 오랜만 안내, 첫 7일 가이드, 브라우저 알림 켜기.
- 「기록한 날」 = 그 서비스에 자료를 저장·수정한 날. `service-gate.js` 가 Supabase 쓰기 요청(플랫폼용 livera_/ds_ 등 제외)을 보고 `ds:write` 신호만 보내고, `datasmith-engage.js` 가 하루 1번 `ds_engage_mark` 호출. 내용은 읽지도 저장하지도 않음.
- 알림(목표를 정한 이용자만): 금요일 17~21시(KST) 이번 주 목표가 남은 경우, 마지막 기록 7~60일 전. `engage_due_notifications` 가 `notify-channels` 실행마다 호출(멱등). 앱 안 알림은 기본 켜짐, 푸시·이메일은 알림 설정에서 켠 경우에만.

## 파일
sql/1060-engage.sql(+rollback) · datasmith-engage.js · service-gate.js(쓰기 신호) · global-nav.js(로더) · netlify/functions/notify-channels.js

## 휴대폰에서 브라우저 알림이 되나요
- PC(Chrome·Edge·Firefox·Safari): 됨. 단, 브라우저를 닫아도 받으려면 OS 알림이 켜져 있어야 함.
- Android Chrome: 됨(홈 화면 추가 없이도).
- iPhone/iPad: iOS 16.4 이상 + Safari 「홈 화면에 추가」한 앱 아이콘으로 열었을 때만 됨. 일반 Safari 탭에서는 안 됨(칩 안에 안내 문구 표시).
- 공통 전제: 서버가 푸시를 보내려면 CI/함수 환경에 VAPID_PRIVATE_KEY(와 이메일용 SMTP)가 설정돼 있어야 함. 설정 여부는 코드로 확인 불가 → 알림 설정에서 푸시를 켜고 테스트 필요.
- 푸시는 1시간 주기 예약 실행 시점에 나감(실시간 아님).

## 점검
- 되돌리기: sql/1060-engage-rollback.sql
- 문구 기준: docs/VOICE-GUIDE.md (해요체, 놀라게 하는 말 금지)
