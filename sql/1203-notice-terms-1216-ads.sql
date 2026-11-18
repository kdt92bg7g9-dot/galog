-- ============================================================
-- [1203] 12월 16일판 미리 알림 공지에 광고 안내 한 줄 더하기 (2026-11-18 밤 대표 지시 「다음 판에 넣어줘」)
--   · 운영자가 쓴 공지 글만 고칩니다. 이용자 기록은 건드리지 않습니다.
--   · 여러 번 실행해도 한 번만 들어갑니다.
--   · 되돌리기: 1203-notice-terms-1216-ads-rollback.sql
-- ============================================================
update public.announcements
set message = replace(replace(message,
  E'- 이미 받은 코드와 이용 중인 권한은 그대로입니다.\n',
  E'- 이미 받은 코드와 이용 중인 권한은 그대로입니다.\n- 12월 19일 이후, 로그인 전 공개 화면에 광고가 표시될 수 있습니다. 기록 화면에는 광고를 넣지 않으며, 입력하신 기록은 광고에 쓰지 않습니다(11월 19일 추가 안내).\n'),
  E'- Codes you already received and the access you have now stay the same.\n',
  E'- Codes you already received and the access you have now stay the same.\n- From December 19, ads may be shown on public pages viewed before logging in. No ads are placed on your record screens, and the records you enter are not used for advertising (added November 19).\n'),
  updated_at = now()
where title like '이용약관·개인정보 처리방침이 12월 16일에 바뀝니다%'
  and message not like '%12월 19일 이후%';
