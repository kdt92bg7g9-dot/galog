-- ============================================================
-- [1185] 약관·처리방침 2026년 12월 16일판 미리 알림 — 홈 공지 1건 (2026-11-16 대표 지시: 플랜 개편은 30일 전 공지 뒤)
--   · announcements 에 공지 1건을 더합니다(홈 위 카드, 7일 숨기기 가능). 이용자 데이터는 바꾸지 않습니다.
--   · 한국어‖EN‖영어 — 영어판은 「‖EN‖」 뒤만 보여 줍니다(os-notice.js).
--   · 되돌리기: 1185-notice-terms-1216-rollback.sql (이 공지만 내림 — 지우지 않고 is_active = false)
-- ============================================================
insert into public.announcements(title, message, is_active, published_at)
select '이용약관·개인정보 처리방침이 12월 16일에 바뀝니다 ‖EN‖ Our Terms and Privacy Policy change on December 16',
'플랜 등급 이름을 없애고, 필요한 서비스만 골라 쓰는 방식으로 바뀝니다.

- 7일 무료 체험은 지금처럼 매출·손익(Business)을 제외한 모든 서비스입니다.
- 체험 뒤 바로 받을 수 있는 이용 코드는 서비스 2개까지입니다. 3개 이상은 운영팀 확인 뒤 발급합니다.
- 이미 받은 코드와 이용 중인 권한은 그대로입니다.
- 계획서는 지금처럼 모든 회원이 쓸 수 있습니다.

12월 16일 이후 처음 들어오실 때 바뀐 내용을 보여 드리고 다시 동의를 여쭙습니다. 동의하지 않으시면 그 전에 탈퇴하실 수 있고, 탈퇴 전에 기록을 내려받을 수 있습니다.

[바뀌는 이용약관 미리 보기](https://datasmith.co.kr/kr/policies/upcoming/terms-2026-12-16.html) · [바뀌는 개인정보 처리방침 미리 보기](https://datasmith.co.kr/kr/policies/upcoming/privacy-2026-12-16.html)
‖EN‖
Plan tier names are going away, and you will choose only the services you need.

- The 7-day free trial stays the same: all services except Sales & P&L (Business).
- Redeem codes you can receive right after the trial cover up to 2 services. Codes for 3 or more are issued after review by our team.
- Codes you already received and the access you have now stay the same.
- Plans (Project) stays available to all members.

The first time you visit on or after December 16, we will show you what changed and ask for your consent again. If you do not agree, you can delete your account before then, and you can download your records first.

[Preview the updated Terms](https://datasmith.co.kr/en/policies/upcoming/terms-2026-12-16.html) · [Preview the updated Privacy Policy](https://datasmith.co.kr/en/policies/upcoming/privacy-2026-12-16.html)',
true, now()
where not exists (select 1 from public.announcements where title like '이용약관·개인정보 처리방침이 12월 16일에 바뀝니다%');
