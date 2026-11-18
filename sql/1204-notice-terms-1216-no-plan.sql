-- ============================================================
-- [1204] 12월 16일판 미리 알림 공지에서 플랜 개편 내용을 빼고 「플랜 종료 · 모든 서비스 이용」과 광고 안내로 바꾸기 (2026-11-19 대표 결정: 플랜을 전부 없앰)
--   · 운영자가 쓴 공지 글 한 건만 고칩니다. 이용자 기록은 건드리지 않습니다.
--   · 여러 번 실행해도 한 번만 바뀝니다.
--   · 되돌리기: 1204-notice-terms-1216-no-plan-rollback.sql
-- ============================================================
update public.announcements
set message = replace(replace(message, $t$플랜 등급 이름을 없애고, 필요한 서비스만 골라 쓰는 방식으로 바뀝니다.

- 7일 무료 체험은 지금처럼 매출·손익(Business)을 제외한 모든 서비스입니다.
- 체험 뒤 바로 받을 수 있는 이용 코드는 서비스 2개까지입니다. 3개 이상은 운영팀 확인 뒤 발급합니다.
- 이미 받은 코드와 이용 중인 권한은 그대로입니다.
- 12월 19일 이후, 로그인 전 공개 화면에 광고가 표시될 수 있습니다. 기록 화면에는 광고를 넣지 않으며, 입력하신 기록은 광고에 쓰지 않습니다(11월 19일 추가 안내).
- 계획서는 지금처럼 모든 회원이 쓸 수 있습니다.

$t$, $t$12월 19일 이후, 로그인 전 공개 화면에 광고가 표시될 수 있습니다.

- 기록 화면에는 광고를 넣지 않으며, 입력하신 기록은 광고에 쓰지 않습니다.
- 플랜 등급 · 7일 무료 체험 · 이용 코드는 11월 19일에 종료했습니다. 지금은 가입하신 회원이 제공 중인 서비스를 이용할 수 있습니다.
- 앞으로 플랜에 관한 사항을 새로 정하게 되면 미리 알려 드리겠습니다(11월 19일 추가 안내).

$t$), $t$Plan tier names are going away, and you will choose only the services you need.

- The 7-day free trial stays the same: all services except Sales & P&L (Business).
- Redeem codes you can receive right after the trial cover up to 2 services. Codes for 3 or more are issued after review by our team.
- Codes you already received and the access you have now stay the same.
- From December 19, ads may be shown on public pages viewed before logging in. No ads are placed on your record screens, and the records you enter are not used for advertising (added November 19).
- Plans (Project) stays available to all members.

$t$, $t$From December 19, ads may be shown on public pages viewed before logging in.

- No ads are placed on your record screens, and the records you enter are not used for advertising.
- Plan tiers, the 7-day free trial and access codes ended on November 19. For now, members can use the services currently offered.
- If we set new terms for plans in the future, we will let you know in advance (added November 19).

$t$),
    updated_at = now()
where title like '이용약관·개인정보 처리방침이 12월 16일에 바뀝니다%'
  and message like '%플랜 등급 이름을 없애고%';
