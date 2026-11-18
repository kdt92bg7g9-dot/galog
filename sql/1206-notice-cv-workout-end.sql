-- ============================================================
-- [1206] 이력서 · 스포츠 종료 예정 공지 한 건 넣기 (2026-11-19 대표 결정: 12월 19일 종료, 30일 전 안내)
--   · 운영자가 쓰는 공지 글 한 건을 새로 넣습니다. 이용자 기록은 건드리지 않습니다.
--   · 여러 번 실행해도 한 번만 들어갑니다.
--   · 되돌리기: 1206-notice-cv-workout-end-rollback.sql
-- ============================================================
insert into public.announcements (title, message, is_active, published_at)
select $t$이력서 · 스포츠가 12월 19일에 종료됩니다 ‖EN‖ Resume and Sports end on December 19$t$,
$t$이력서와 스포츠는 2026년 12월 19일에 종료합니다.

- 12월 19일까지는 지금처럼 쓸 수 있습니다.
- 남기고 싶은 기록은 내 계정의 「통합 백업」으로 내려받으시길 바랍니다.
- 종료한 뒤에도 30일 동안은 요청하시면 기록을 내려받을 수 있습니다. 그 뒤에는 두 서비스의 기록을 파기합니다.
- 장부와 돌봄은 지금처럼 계속 쓸 수 있습니다.

[통합 백업으로 가기](https://datasmith.co.kr/kr/account.html#backup-card)
‖EN‖
Resume and Sports end on December 19, 2026.

- You can use them as usual until December 19.
- Download any records you want to keep with the full backup in My Account.
- For 30 days after they end, you can still request a download of your records. After that, the records of these two services are destroyed.
- Ledger and Care stay available as they are now.

[Go to the full backup](https://datasmith.co.kr/en/account.html#backup-card)$t$,
true, now()
where not exists (select 1 from public.announcements where title like '이력서 · 스포츠가 12월 19일에 종료됩니다%');
