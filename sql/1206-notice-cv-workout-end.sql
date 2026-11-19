-- ============================================================
-- [1206] 이력서 · 스포츠 종료 예정 공지 한 건 넣기 (2026-11-19 대표 결정: 12월 19일 종료, 30일 전 안내)
--   · 운영자가 쓰는 공지 글 한 건을 새로 넣습니다. 이용자 기록은 건드리지 않습니다.
--   · 여러 번 실행해도 한 번만 들어갑니다.
--   · 2026-11-19 낮: 대표 말씀대로 글을 고쳐 운영의 같은 공지에 덮어씀(감사 인사 · 양해 · 백업과 탈퇴 링크 · 기한 뒤에는 어렵다는 안내)
--   · 되돌리기: 1206-notice-cv-workout-end-rollback.sql
-- ============================================================
insert into public.announcements (title, message, is_active, published_at)
select $t$이력서 · 스포츠가 12월 19일에 종료됩니다 ‖EN‖ Resume and Sports end on December 19$t$,
$t$DATASMITH는 아직 서비스를 다듬어 가는 중입니다. 그런데도 관심을 갖고 써 주셔서 감사합니다.

서비스의 방향을 더 또렷하게 잡기 위해 이력서와 스포츠를 2026년 12월 19일에 종료하기로 했습니다. 너그러운 양해를 부탁드립니다.

- 12월 19일까지는 지금처럼 쓸 수 있습니다.
- 이력서나 스포츠를 보고 가입하신 분은 기록을 내려받거나 탈퇴하실 수 있습니다. 두 가지 모두 내 계정에서 언제든 직접 하실 수 있습니다.
- 기록 내려받기는 2027년 1월 18일까지 할 수 있습니다. 그 뒤에는 두 서비스의 기록을 파기하므로 따로 도와 드리기 어렵습니다.
- 장부와 돌봄은 지금처럼 계속 쓸 수 있습니다.

[기록 내려받기(통합 백업)](https://datasmith.co.kr/kr/account.html#backup-card) · [탈퇴하기](https://datasmith.co.kr/kr/account.html#wd-box)
‖EN‖
DATASMITH is still being refined, and we are grateful that you have taken an interest and used it anyway.

To give the service a sharper focus, we have decided to end Resume and Sports on December 19, 2026. Thank you for your understanding.

- You can use them as usual until December 19.
- If you signed up for Resume or Sports, you can download your records or delete your account. Both are available anytime in My Account.
- Records can be downloaded until January 18, 2027. After that, the records of these two services are destroyed, so we will not be able to help separately.
- Ledger and Care stay available as they are now.

[Download your records (full backup)](https://datasmith.co.kr/en/account.html#backup-card) · [Delete your account](https://datasmith.co.kr/en/account.html#wd-box)$t$,
true, now()
where not exists (select 1 from public.announcements where title like '이력서 · 스포츠가 12월 19일에 종료됩니다%');
