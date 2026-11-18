-- [1203] 되돌리기 — 공지에서 광고 안내 한 줄을 뺍니다.
update public.announcements
set message = replace(replace(message,
  E'- 12월 19일 이후, 로그인 전 공개 화면에 광고가 표시될 수 있습니다. 기록 화면에는 광고를 넣지 않으며, 입력하신 기록은 광고에 쓰지 않습니다(11월 19일 추가 안내).\n', ''),
  E'- From December 19, ads may be shown on public pages viewed before logging in. No ads are placed on your record screens, and the records you enter are not used for advertising (added November 19).\n', ''),
  updated_at = now()
where title like '이용약관·개인정보 처리방침이 12월 16일에 바뀝니다%';
